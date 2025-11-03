"use client"

import { useEffect, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Mail } from "lucide-react"
import { BadgeCategory } from "@/shared/ui/badge-category"
import DOMPurify from "dompurify"
import { formatCompactDateTime } from "@/shared/lib/date-utils"

interface MessageDetailProps {
  sender: string
  senderEmail: string
  subject: string
  content: string
  contentType?: string
  htmlContent?: string | null
  timestamp: string
  category: "order-change" | "product-availability" | "double-booking" | "general"
}

export function MessageDetail({ sender, senderEmail, subject, content, contentType, htmlContent, timestamp, category }: MessageDetailProps) {
  const emailContentRef = useRef<HTMLDivElement>(null)
  const isHtml = contentType === 'text/html' && htmlContent

  useEffect(() => {
    if (isHtml && emailContentRef.current && htmlContent) {
      const sanitized = DOMPurify.sanitize(htmlContent, {
        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'span', 'img', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'blockquote', 'pre', 'code', 'hr', 'b', 'i', 'font', 'center', 'section', 'article', 'header', 'footer', 'nav', 'aside', 'main'],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'width', 'height', 'style', 'class', 'id', 'color', 'size', 'face', 'align', 'valign', 'colspan', 'rowspan', 'border', 'cellpadding', 'cellspacing', 'bgcolor', 'background', 'dir', 'lang'],
        ALLOW_DATA_ATTR: true,
        ALLOW_UNKNOWN_PROTOCOLS: false,
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'meta', 'link'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout', 'onfocus', 'onblur'],
        KEEP_CONTENT: true,
        RETURN_DOM: false,
        RETURN_DOM_FRAGMENT: false,
        RETURN_TRUSTED_TYPE: false
      })
      
      emailContentRef.current.innerHTML = sanitized
      
      const links = emailContentRef.current.querySelectorAll('a')
      links.forEach(link => {
        const href = link.getAttribute('href')
        if (href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:'))) {
          link.setAttribute('target', '_blank')
          link.setAttribute('rel', 'noopener noreferrer')
        }
      })

      const images = emailContentRef.current.querySelectorAll('img')
      images.forEach(img => {
        img.style.maxWidth = '100%'
        img.style.height = 'auto'
      })
    }
  }, [isHtml, htmlContent])

  return (
    <Card className="p-6">
      <div className="flex items-start gap-4 mb-6">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Mail className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-1">
            <h2 className="font-semibold text-lg text-foreground">{sender}</h2>
            <BadgeCategory category={category} />
          </div>
          <p className="text-sm text-muted-foreground mb-1 truncate">{senderEmail}</p>
          <p className="text-xs text-muted-foreground mb-2">{formatCompactDateTime(timestamp)}</p>
          <h3 className="font-medium text-foreground">{subject}</h3>
        </div>
      </div>
      <div className="prose prose-sm dark:prose-invert max-w-none">
        {isHtml ? (
          <div
            ref={emailContentRef}
            className="email-content text-foreground leading-relaxed break-words"
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: '14px',
              lineHeight: '1.6',
              color: 'inherit'
            }}
          />
        ) : (
          <div className="text-foreground leading-relaxed whitespace-pre-wrap break-words">{content}</div>
        )}
      </div>
    </Card>
  )
}
