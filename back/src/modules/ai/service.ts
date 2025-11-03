import Groq from 'groq-sdk'
import { EmailClassificationCache } from './cache'
import { ContextService } from '../context/queries'

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || ''
})

async function callGroqWithRetry<T>(
  apiCall: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: any = null
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await apiCall()
    } catch (error: any) {
      lastError = error
      
      const isRateLimit = error?.status === 429 || error?.code === 'rate_limit_exceeded'
      
      if (!isRateLimit || attempt === maxRetries) {
        throw error
      }
      
      const retryAfter = error?.headers?.['retry-after'] 
        ? parseInt(error.headers['retry-after']) * 1000
        : baseDelay * Math.pow(2, attempt)
      
      const delay = Math.min(retryAfter, 30000)
      
      console.log(`Rate limit hit, retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries + 1})`)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }
  
  throw lastError
}

export abstract class AI {
  static async analyzeEmail(emailId: string, subject: string, content: string, sender: string) {
    // Step 1: Extract business context from email
    const extractedContext = await this.extractBusinessContext(content)
    
    // Step 2: Have AI analyze what database queries are needed
    const analysisPrompt = `Analyze this email and determine what database information is needed to answer it properly.

Email:
Subject: ${subject}
Content: ${content.substring(0, 2000)}
From: ${sender}

Extracted Information:
- Order ID: ${extractedContext.orderId || 'None'}
- Product Name: ${extractedContext.productName || 'None'}
- Location: ${extractedContext.location || 'None'}
- Date: ${extractedContext.date || 'None'}
- Time: ${extractedContext.time || 'None'}
- Staff: ${extractedContext.staff || 'None'}
- Customer Email (from content): ${extractedContext.customerEmail || 'None'}

Determine what the customer is asking for and what database queries should be made:
1. If asking about orders: Query orders table
2. If asking about products/availability/stock: Query products table (specific product or all products)
3. If asking about bookings/reservations: Query bookings table
4. Be smart - if asking "what products do you have", query ALL products
5. If asking about a specific product by name, query that specific product
6. If mentioning an order number, query that order
7. If mentioning dates/times for appointments, query bookings

Return JSON:
{
  "needsOrderInfo": true/false,
  "needsProductInfo": true/false,
  "needsAllProducts": true/false (if asking about general availability),
  "needsBookingInfo": true/false,
  "customerIntent": "brief description of what customer wants"
}`

    let queryInstructions: any = {
      needsOrderInfo: false,
      needsProductInfo: false,
      needsAllProducts: false,
      needsBookingInfo: false,
      customerIntent: ''
    }

    try {
      const analysisCompletion = await callGroqWithRetry(() =>
        groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'You are an intelligent assistant that analyzes customer emails to determine what database queries are needed. Always respond with valid JSON only.'
            },
            {
              role: 'user',
              content: analysisPrompt
            }
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' }
        })
      )

      const analysisText = analysisCompletion.choices[0]?.message?.content || '{}'
      queryInstructions = JSON.parse(analysisText)
    } catch (error) {
      console.error('Error analyzing query needs:', error)
      // Fallback to extracted context
      queryInstructions.needsOrderInfo = !!extractedContext.orderId
      queryInstructions.needsProductInfo = !!extractedContext.productName
      queryInstructions.needsBookingInfo = !!(extractedContext.date || extractedContext.time)
      
      // Smart fallback for product queries
      const lowerContent = content.toLowerCase()
      if (!queryInstructions.needsProductInfo && 
          (lowerContent.includes('product') || lowerContent.includes('available') || 
           lowerContent.includes('what do you have') || lowerContent.includes('stock'))) {
        if (lowerContent.includes('what product') || lowerContent.includes('what do you have')) {
          queryInstructions.needsAllProducts = true
        } else {
          queryInstructions.needsProductInfo = true
        }
      }
    }

    // Step 3: Query database based on AI's analysis
    let databaseFindings: any = {}
    let orderContext = null
    let productContext = null
    let bookingContext = null

    if (queryInstructions.needsOrderInfo && extractedContext.orderId) {
      orderContext = await ContextService.queryOrderContext(extractedContext.orderId)
      if (orderContext) {
        databaseFindings.order = orderContext
      }
    }

    if (queryInstructions.needsAllProducts) {
      // Customer wants to see all available products
      const allProducts = await ContextService.queryAllProducts()
      if (allProducts.length > 0) {
        databaseFindings.allProducts = allProducts
      }
    } else if (queryInstructions.needsProductInfo) {
      // Try to find specific product
      if (extractedContext.productName) {
        productContext = await ContextService.queryProductContext(
          extractedContext.productName,
          extractedContext.location || undefined
        )
        if (productContext) {
          databaseFindings.product = productContext
        }
      } else {
        // Try keyword matching
        const lowerContent = content.toLowerCase()
        const productKeywords = ['iphone', 'sneaker', 'nike', 'adidas', 'puma', 'shoe', 'phone']
        for (const keyword of productKeywords) {
          if (lowerContent.includes(keyword)) {
            const foundProduct = await ContextService.queryProductContext(keyword)
            if (foundProduct) {
              productContext = foundProduct
              databaseFindings.product = foundProduct
              break
            }
          }
        }
      }
    }

    // IMPORTANT: Use email from content if customer specified it, otherwise use sender email
    // This allows customers to query bookings/orders for other accounts
    // Example: "i made bookings with petr.klein@example.com" -> use petr.klein@example.com, not sender's email
    const senderEmailMatch = sender.match(/<(.+)>/)
    const senderEmail = senderEmailMatch?.[1] || sender
    const customerEmail = extractedContext.customerEmail || senderEmail
    
    if (queryInstructions.needsBookingInfo) {
      bookingContext = await ContextService.queryBookingContext(
        customerEmail,
        extractedContext.date || undefined
      )
      if (bookingContext) {
        databaseFindings.bookings = bookingContext
      }
    }

    // Step 4: Build AI prompt with database findings and customer intent
    const databaseInfo = Object.keys(databaseFindings).length > 0
      ? `\n\nDATABASE FINDINGS:\n${JSON.stringify(databaseFindings, null, 2)}`
      : '\n\nNo matching records found in database.'

    const prompt = `You are an AI assistant that analyzes customer service emails and suggests ONE dynamic action based on database context.

CUSTOMER INTENT: ${queryInstructions.customerIntent || 'Needs to be determined from email'}

Email Details:
- From: ${sender}
- Subject: ${subject}
- Content: ${content.substring(0, 3000)}

Extracted Information:
- Order ID: ${extractedContext.orderId || 'None'}
- Product Name: ${extractedContext.productName || 'None'}
- Location: ${extractedContext.location || 'None'}
- Date: ${extractedContext.date || 'None'}
- Time: ${extractedContext.time || 'None'}
- Staff: ${extractedContext.staff || 'None'}
- Customer Email (from content): ${extractedContext.customerEmail || 'None (using sender email)'}
- Other Info: ${JSON.stringify(extractedContext.extractedInfo)}
${databaseInfo}

Analyze this email and:
1. Determine category: order-change, product-availability, double-booking, or general
2. Understand what the customer needs based on the email AND database findings
3. Generate ONE dynamic action ONLY IF a database change is needed:
   - If the customer request requires updating the database (changing order, updating stock, cancelling booking, etc.), generate the action
   - If the customer just needs information or a simple reply, set suggestedAction to null
   - When generating an action:
     * Uses the database findings to suggest a specific update
     * Describes exactly what database change will happen
     * Includes all necessary parameters for the update
     * Explains the action in human-readable terms
4. Compose an email reply that addresses the customer's request using information from the database.
   CRITICAL: If database findings are provided, you MUST use the ACTUAL data from the database in your reply.
   - If product information is in databaseFindings.product, use the EXACT product names, stock levels, and locations from the database
   - If order information is in databaseFindings.order, use the EXACT order details, items, and status from the database
   - If booking information is in databaseFindings.bookings, use the EXACT booking details, dates, times, and staff from the database
   - NEVER make up or guess product names, stock levels, or other information - ONLY use what's in the database findings
   - If database findings show specific products (e.g., "Nike Air", "iPhone 17 Pro"), mention those exact products with their actual stock levels
   - If asking about product availability and database has product info, list the actual products and their stock levels from the database
   - If databaseFindings.allProducts is provided (array of all products), list ALL products from the database with their names and stock levels
   - Example: If database shows "Nike Air: 15 units at central warehouse, 5 units at Chodov store" and "iPhone 17 Pro: 3 units at central warehouse", mention these EXACT products and numbers
   IMPORTANT: End the email reply with "Sent with Whisper" or "Best regards,\nWhisper Team" to include our app branding.

Return your response as JSON with this structure:
{
  "category": "order-change|product-availability|double-booking|general",
  "summary": "Brief summary of what customer needs",
  "suggestedAction": null OR {
    "actionType": "dynamic action type (e.g., 'update_order_item', 'cancel_booking', 'update_stock')",
    "parameters": {
      "orderId": "order ID if applicable",
      "itemIndex": 0,
      "changes": {"size": 43},
      "bookingId": "booking ID if applicable",
      "productName": "product name if applicable",
      "location": "location if applicable",
      "quantity": 0,
      "newStatus": "status if applicable",
      "note": "note text if applicable"
    },
    "description": "Human-readable description of what this action will do",
    "databaseChange": "Specific description of what will change in the database (e.g., 'Update order #45781: change size from 42 to 43 in items array at index 0')"
  },
  "emailReply": "Complete email reply addressing customer's request with information from database"
}`

    try {
      const completion = await callGroqWithRetry(() =>
        groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'You are a helpful customer service AI assistant. Always respond with valid JSON only. Generate ONE dynamic action based on database context.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          response_format: { type: 'json_object' }
        })
      )

      const responseText = completion.choices[0]?.message?.content || '{}'
      const parsed = JSON.parse(responseText)

      return {
        emailId,
        category: parsed.category || 'general',
        summary: parsed.summary || 'No summary available',
        suggestedAction: parsed.suggestedAction || null,
        emailReply: parsed.emailReply || null,
        databaseFindings: databaseFindings
      }
    } catch (error) {
      console.error('Error analyzing email:', error)
      return {
        emailId,
        category: 'general' as const,
        summary: 'Failed to analyze email',
        suggestedAction: null,
        emailReply: null,
        databaseFindings: {}
      }
    }
  }

  static async generateReply(emailId: string, subject: string, content: string, context?: string) {
    const prompt = `Generate a professional, helpful email reply to this customer inquiry.

Original Email:
Subject: ${subject}
Content: ${content}

${context ? `Additional Context: ${context}` : ''}

Requirements:
- Be professional and friendly
- Address the customer's concern directly
- If order/product information is mentioned, reference it
- Keep it concise but complete
- Use appropriate tone for the situation
- IMPORTANT: End the email with "Sent with Whisper" or "Best regards,\nWhisper Team" to include our app branding

Return JSON with:
{
  "reply": "The full reply text",
  "subject": "Re: ${subject}" or appropriate subject
}`

    try {
      const completion = await callGroqWithRetry(() =>
        groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'You are a professional customer service assistant. Always respond with valid JSON only.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          response_format: { type: 'json_object' }
        })
      )

      const responseText = completion.choices[0]?.message?.content || '{}'
      const parsed = JSON.parse(responseText)

      return {
        reply: parsed.reply || 'Thank you for your email. We will get back to you soon.',
        subject: parsed.subject || `Re: ${subject}`
      }
    } catch (error) {
      return {
        reply: 'Thank you for your email. We have received your message and will respond shortly.',
        subject: `Re: ${subject}`
      }
    }
  }

  static async extractBusinessContext(content: string) {
    const prompt = `Extract business-relevant information from this email content:
${content}

Look for and extract:
- Order numbers (various formats: #12345, order-123, Order 12345, order number 12345, etc.)
- Product names (e.g., "Nike Air", "iPhone 17 Pro", "sneakers", "massage")
- Product specifications:
  - Sizes (e.g., "size 42", "42", "size M", "M")
  - Quantities (e.g., "2 pairs", "quantity: 1")
  - Colors or variants
- Dates and times:
  - Dates (e.g., "May 22", "2025-05-22", "tomorrow", "next week")
  - Times (e.g., "2:00 PM", "14:00", "2pm", "afternoon")
- Location/store names (e.g., "Chodov store", "warehouse", "store")
- Service provider names (e.g., "Lenka", "Jana", staff names)
- Email addresses mentioned in the content (especially for booking queries - e.g., "bookings with petr.klein@example.com mail")
- Booking/reservation references:
  - Booking IDs
  - Appointment times
  - Service types (e.g., "massage", "facial")

Return as JSON:
{
  "orderId": "order number if found (remove # and spaces)",
  "productName": "product name if mentioned",
  "location": "location/store name if mentioned",
  "date": "date if mentioned",
  "time": "time if mentioned",
  "staff": "staff/service provider name if mentioned",
  "customerEmail": "email address mentioned in content if found (for bookings/orders)",
  "extractedInfo": {
    "sizes": [],
    "quantities": [],
    "dates": [],
    "times": [],
    "other": {}
  }
}`

    try {
      const completion = await callGroqWithRetry(() =>
        groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'Extract structured information from emails. Return valid JSON only.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' }
        })
      )

      const responseText = completion.choices[0]?.message?.content || '{}'
      const parsed = JSON.parse(responseText)
      return {
        orderId: parsed.orderId || null,
        productName: parsed.productName || null,
        location: parsed.location || null,
        date: parsed.date || null,
        time: parsed.time || null,
        staff: parsed.staff || null,
        customerEmail: parsed.customerEmail || null,
        extractedInfo: parsed.extractedInfo || {}
      }
    } catch (error) {
      return {
        orderId: null,
        productName: null,
        location: null,
        date: null,
        time: null,
        staff: null,
        customerEmail: null,
        extractedInfo: {}
      }
    }
  }

  static async classifyEmailSender(subject: string, content: string, sender: string, senderEmail: string): Promise<boolean> {
    const cachedResult = await EmailClassificationCache.getClassification(subject, sender, senderEmail, content)
    if (cachedResult !== null) {
      return cachedResult
    }

    const emailContent = content.length > 3000 ? content.substring(0, 3000) + '...' : content
    
    const prompt = `Carefully analyze this email to determine if it's from a real person or automated/spam/newsletter.

Email Details:
- From: ${sender} (${senderEmail})
- Subject: ${subject}
- Full Content: ${emailContent}

IMPORTANT: Read the ENTIRE email content carefully before classifying. Real person emails often have:
- Personal questions or concerns
- Specific details about their situation
- Conversational tone with natural language
- Questions asking for help or information
- Personal context or details

Classify as REAL PERSON if:
- Written by a human with personal concerns/questions/requests
- Contains natural language, personal tone, or specific requests
- Appears to be a genuine customer inquiry or personal message
- Contains conversational elements or asks questions
- Direct personal communication addressing you specifically
- Contains personal details, specific situations, or context
- Asks for help, information, or has a specific request
- Has a personal greeting and closing (even if informal)
- Contains natural language variations and personal touches

Classify as SPAM/AUTOMATED/NEWSLETTER ONLY if:
- CLEARLY automatic notifications (order confirmations, shipping updates, receipts, invoices)
- CLEARLY marketing/newsletter emails (job listings, promotions, newsletters)
- CLEARLY system-generated messages with NO personal interaction
- Email EXPLICITLY says "do not reply", "noreply", "no-reply" in sender or content
- EXPLICITLY states "please do not reply", "generated automatically", "automatically generated"
- Contains ONLY billing/receipt information with NO personal questions
- Contains ONLY unsubscribe links and promotional content with NO personal message
- Contains ONLY automated service confirmations/summaries with NO questions or personal content
- Contains ONLY template-based content with NO personalization or specific questions

BE CAREFUL: Even if an email contains some automated elements (like receipts or service confirmations), if it ALSO contains personal questions, concerns, or requests from a real person, classify it as REAL PERSON.

Return JSON:
{
  "isRealPerson": true or false,
  "reason": "Brief explanation"
}`

    try {
      const completion = await callGroqWithRetry(() =>
        groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'You are an email classification assistant. Always respond with valid JSON only.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' }
        })
      )

      const responseText = completion.choices[0]?.message?.content || '{}'
      const parsed = JSON.parse(responseText)
      
      const isRealPerson = parsed.isRealPerson === true
      
      await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
      
      return isRealPerson
    } catch (error) {
      const lowerSender = senderEmail.toLowerCase()
      const lowerSubject = subject.toLowerCase()
      const lowerContent = content.toLowerCase()
      
      const newsletterDomains = [
        'jobs.cz',
        'jobsite',
        'newsletter',
        'noreply',
        'no-reply',
        'donotreply',
        'automated',
        'notification',
        'marketing',
        'promo',
        'bulk',
        'mailing',
        'alerts'
      ]
      
      if (newsletterDomains.some(domain => lowerSender.includes(domain))) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      if (lowerSender.includes('service') && lowerSender.includes('@')) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      const automatedKeywords = [
        'order confirmation',
        'shipping confirmation',
        'receipt',
        'invoice',
        'payment confirmation',
        'unsubscribe',
        'odhlásit',
        'update preferences',
        'manage subscriptions',
        'your order',
        'has been shipped',
        'has been delivered',
        'track your order',
        'automated',
        'system generated',
        'generated automatically',
        'please do not reply',
        'do not reply',
        'this email was generated',
        'newsletter',
        'job listing',
        'job listings',
        'nabídky práce',
        'pracovní příležitosti',
        'doporučujeme',
        'new offers',
        'přihlášení k odběru',
        'marketing',
        'promo',
        'promotion',
        'bulk email',
        'mass mailing',
        'rent report',
        'transaction report',
        'service report',
        'report number',
        'amount paid',
        'total amount',
        'vat',
        'date of issue',
        'thank you for using',
        'carsharing',
        'rental',
        'subscription',
        'billing',
        'payment summary'
      ]
      
      const subjectContent = `${lowerSubject} ${lowerContent}`
      if (automatedKeywords.some(keyword => subjectContent.includes(keyword))) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      if (lowerContent.includes('do not reply') || 
          lowerContent.includes('do not reply to this email') ||
          lowerContent.includes('please do not reply') ||
          lowerContent.includes('generated automatically') ||
          lowerContent.includes('this email was generated') ||
          lowerContent.includes('automatically generated')) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      if (lowerContent.includes('thank you for using') && 
          (lowerContent.includes('report') || lowerContent.includes('receipt') || lowerContent.includes('invoice'))) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      if ((lowerContent.includes('report number') || lowerContent.includes('číslo') || lowerContent.includes('čísla')) &&
          (lowerContent.includes('amount') || lowerContent.includes('částka') || lowerContent.includes('cena'))) {
        const isRealPerson = false
        await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
        return isRealPerson
      }
      
      const isRealPerson = true
      await EmailClassificationCache.saveClassification(subject, sender, senderEmail, content, isRealPerson)
      return isRealPerson
    }
  }
}
