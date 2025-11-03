import { supabase } from '../../utils/supabase'
import crypto from 'crypto'

export abstract class EmailClassificationCache {
  private static generateEmailHash(subject: string, sender: string, senderEmail: string, content: string): string {
    const data = `${subject}|${sender}|${senderEmail}|${content.substring(0, 2000)}`
    return crypto.createHash('sha256').update(data).digest('hex')
  }

  static async getClassification(subject: string, sender: string, senderEmail: string, content: string): Promise<boolean | null> {
    try {
      if (!supabase) {
        return null
      }

      const emailHash = this.generateEmailHash(subject, sender, senderEmail, content)
      
      const { data, error } = await supabase
        .from('email_classifications')
        .select('is_real_person')
        .eq('email_hash', emailHash)
        .single()

      if (error || !data) {
        return null
      }

      return (data as any).is_real_person === true
    } catch (error) {
      return null
    }
  }

  static async saveClassification(
    subject: string,
    sender: string,
    senderEmail: string,
    content: string,
    isRealPerson: boolean
  ): Promise<void> {
    try {
      if (!supabase) {
        return
      }

      const emailHash = this.generateEmailHash(subject, sender, senderEmail, content)
      
      await supabase
        .from('email_classifications')
        .upsert({
          email_hash: emailHash,
          is_real_person: isRealPerson,
          sender: sender,
          sender_email: senderEmail,
          subject: subject.substring(0, 200),
          updated_at: new Date().toISOString()
        } as any, {
          onConflict: 'email_hash'
        })
    } catch (error) {
    }
  }

  static async clearClassification(subject: string, sender: string, senderEmail: string, content: string): Promise<void> {
    try {
      if (!supabase) {
        return
      }

      const emailHash = this.generateEmailHash(subject, sender, senderEmail, content)
      
      await supabase
        .from('email_classifications')
        .delete()
        .eq('email_hash', emailHash)
    } catch (error) {
    }
  }
}

