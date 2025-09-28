import { randomUUID } from 'crypto';
import { supabase } from '../config/supabase';
import { studentQueries } from '../database/queries';
import { ThresholdAlert } from './pledgeMonitoring';

export interface NotificationPayload {
  type: 'threshold_reached' | 'discount_unlocked' | 'referral_code_generated' | 'pledge_reminder';
  recipient_id: string;
  title: string;
  message: string;
  data?: any;
  channels: ('email' | 'sms' | 'push')[];
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

/**
 * Notification service for automated alerts and communications
 * Handles email, SMS, and push notifications for threshold achievements
 */
export class NotificationService {
  private static instance: NotificationService;

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Send threshold achievement notification to property managers
   */
  async notifyThresholdReached(alert: ThresholdAlert): Promise<void> {
    try {
      // Get all managers (in a real app, you'd filter by property ownership)
      const managers = await this.getManagersForNotification();

      const notification: NotificationPayload = {
        type: 'threshold_reached',
        recipient_id: 'managers', // Broadcast to all managers
        title: '🎉 Discount Threshold Reached!',
        message: `${alert.apartment_name} - ${alert.floor_plan_name} has reached ${alert.threshold_reached} pledges, unlocking ${alert.discount_percentage}% discount!`,
        data: {
          alert,
          action_required: 'Referral codes have been automatically generated'
        },
        channels: ['email', 'push']
      };

      // Send to each manager
      for (const manager of managers) {
        await this.sendNotification({
          ...notification,
          recipient_id: manager.id
        });
      }

      console.log(`📧 Threshold notification sent to ${managers.length} managers`);
    } catch (error) {
      console.error('Error sending threshold notification:', error);
    }
  }

  /**
   * Send referral code notification to pledged students
   */
  async notifyReferralCodeGenerated(
    floor_plan_id: string,
    referral_codes: string[],
    discount_percentage: number
  ): Promise<void> {
    try {
      // Get all students who pledged to this floor plan
      const pledgedStudents = await this.getPledgedStudents(floor_plan_id);

      for (const student of pledgedStudents) {
        const notification: NotificationPayload = {
          type: 'referral_code_generated',
          recipient_id: student.id,
          title: '🎊 Discount Unlocked - Share Your Code!',
          message: `Great news! Your apartment has reached the discount threshold. You now have ${discount_percentage}% off and referral codes to share with friends!`,
          data: {
            discount_percentage,
            referral_codes,
            floor_plan_id
          },
          channels: ['email', 'push']
        };

        await this.sendNotification(notification);
      }

      console.log(`📱 Referral code notifications sent to ${pledgedStudents.length} students`);
    } catch (error) {
      console.error('Error sending referral code notifications:', error);
    }
  }

  /**
   * Send pledge reminder to inactive students
   */
  async sendPledgeReminders(): Promise<void> {
    try {
      // This would typically be called by a scheduled job
      // Find students who viewed apartments but haven't pledged recently

      const reminderTemplate = this.createPledgeReminderTemplate();

      // Implementation would involve:
      // 1. Query students with no recent activity
      // 2. Find apartments they viewed but didn't pledge to
      // 3. Send personalized reminders

      console.log('📅 Pledge reminder system would run here');

      // TODO: Implement based on user activity tracking
    } catch (error) {
      console.error('Error sending pledge reminders:', error);
    }
  }

  /**
   * Core notification sending logic
   */
  private async sendNotification(payload: NotificationPayload): Promise<void> {
    try {
      // Store notification in database for tracking
      await this.storeNotification(payload);

      // Send via different channels
      for (const channel of payload.channels) {
        switch (channel) {
          case 'email':
            await this.sendEmail(payload);
            break;
          case 'sms':
            await this.sendSMS(payload);
            break;
          case 'push':
            await this.sendPushNotification(payload);
            break;
        }
      }
    } catch (error) {
      console.error('Error sending notification:', error);
    }
  }

  /**
   * Send email notification
   */
  private async sendEmail(payload: NotificationPayload): Promise<void> {
    try {
      // Get recipient email
      const student = await studentQueries.findById(payload.recipient_id);
      if (!student?.email) return;

      const template = this.generateEmailTemplate(payload);

      // TODO: Integrate with email service (SendGrid, AWS SES, etc.)
      console.log(`📧 Email would be sent to ${student.email}:`, {
        subject: template.subject,
        preview: template.text.substring(0, 100) + '...'
      });

      // In a real implementation:
      // await emailService.send({
      //   to: student.email,
      //   subject: template.subject,
      //   html: template.html,
      //   text: template.text
      // });

    } catch (error) {
      console.error('Error sending email:', error);
    }
  }

  /**
   * Send SMS notification
   */
  private async sendSMS(payload: NotificationPayload): Promise<void> {
    try {
      // TODO: Integrate with SMS service (Twilio, AWS SNS, etc.)
      console.log(`📱 SMS would be sent:`, {
        recipient: payload.recipient_id,
        message: payload.message.substring(0, 160) // SMS character limit
      });

      // In a real implementation:
      // await smsService.send({
      //   to: student.phone,
      //   message: payload.message
      // });

    } catch (error) {
      console.error('Error sending SMS:', error);
    }
  }

  /**
   * Send push notification
   */
  private async sendPushNotification(payload: NotificationPayload): Promise<void> {
    try {
      // TODO: Integrate with push notification service (FCM, APNs, etc.)
      console.log(`🔔 Push notification would be sent:`, {
        recipient: payload.recipient_id,
        title: payload.title,
        body: payload.message
      });

      // In a real implementation:
      // await pushService.send({
      //   tokens: userDeviceTokens,
      //   notification: {
      //     title: payload.title,
      //     body: payload.message
      //   },
      //   data: payload.data
      // });

    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }

  /**
   * Store notification in database for tracking and history
   */
  private async storeNotification(payload: NotificationPayload): Promise<void> {
    try {
      // TODO: Create notifications table and store
      const notificationRecord = {
        id: randomUUID(),
        type: payload.type,
        recipient_id: payload.recipient_id,
        title: payload.title,
        message: payload.message,
        data: JSON.stringify(payload.data),
        channels: payload.channels,
        sent_at: new Date().toISOString(),
        status: 'sent'
      };

      console.log('💾 Notification stored:', notificationRecord.id);

      // In a real implementation:
      // await supabase.from('notifications').insert(notificationRecord);

    } catch (error) {
      console.error('Error storing notification:', error);
    }
  }

  /**
   * Generate email template based on notification type
   */
  private generateEmailTemplate(payload: NotificationPayload): EmailTemplate {
    switch (payload.type) {
      case 'threshold_reached':
        return this.createThresholdReachedTemplate(payload);
      case 'referral_code_generated':
        return this.createReferralCodeTemplate(payload);
      default:
        return this.createGenericTemplate(payload);
    }
  }

  /**
   * Create threshold reached email template
   */
  private createThresholdReachedTemplate(payload: NotificationPayload): EmailTemplate {
    const alert = payload.data?.alert as ThresholdAlert;

    return {
      subject: `🎉 Discount Threshold Reached - ${alert?.apartment_name}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #007AFF;">🎉 Great News! Discount Threshold Reached</h2>
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>${alert?.apartment_name} - ${alert?.floor_plan_name}</h3>
            <p><strong>Pledges:</strong> ${alert?.new_count} (up from ${alert?.old_count})</p>
            <p><strong>Discount Unlocked:</strong> ${alert?.discount_percentage}% off monthly rent</p>
            <p><strong>Referral Codes Generated:</strong> ${alert?.referral_codes_generated?.length || 0}</p>
          </div>
          <p>Students can now share their referral codes to help others get the discount!</p>
          <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0;"><strong>Generated Codes:</strong></p>
            <ul>
              ${alert?.referral_codes_generated?.map(code => `<li><code>${code}</code></li>`).join('') || ''}
            </ul>
          </div>
        </div>
      `,
      text: `Great news! ${alert?.apartment_name} - ${alert?.floor_plan_name} has reached ${alert?.new_count} pledges, unlocking ${alert?.discount_percentage}% discount. Referral codes: ${alert?.referral_codes_generated?.join(', ') || 'None'}`
    };
  }

  /**
   * Create referral code email template
   */
  private createReferralCodeTemplate(payload: NotificationPayload): EmailTemplate {
    const { discount_percentage, referral_codes } = payload.data;

    return {
      subject: `🎊 Your Discount is Active - Share Your Referral Code!`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #10B981;">🎊 Congratulations! Your Discount is Now Active</h2>
          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #bbf7d0;">
            <h3 style="color: #065f46; margin-top: 0;">You've Unlocked ${discount_percentage}% Off!</h3>
            <p>Your apartment has reached the pledge threshold. You now qualify for the group discount!</p>
          </div>

          <h3>Share Your Referral Codes:</h3>
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            ${referral_codes?.map((code: string) => `
              <div style="background: white; padding: 15px; margin: 10px 0; border-radius: 6px; border: 2px dashed #007AFF;">
                <code style="font-size: 18px; font-weight: bold; color: #007AFF;">${code}</code>
                <p style="margin: 10px 0 0 0; font-size: 14px; color: #666;">Share this code with friends to help them get the same discount!</p>
              </div>
            `).join('') || ''}
          </div>

          <p><strong>Next Steps:</strong></p>
          <ol>
            <li>Contact your apartment manager to apply the discount</li>
            <li>Share your referral codes with friends</li>
            <li>Help others join your group for even better discounts!</li>
          </ol>
        </div>
      `,
      text: `Congratulations! You've unlocked ${discount_percentage}% off your rent. Share these referral codes with friends: ${referral_codes?.join(', ') || 'None'}`
    };
  }

  /**
   * Create pledge reminder email template
   */
  private createPledgeReminderTemplate(): EmailTemplate {
    return {
      subject: '🏠 Don\'t Miss Out - Apartments You Viewed Are Getting Close!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #007AFF;">🏠 Your Favorite Apartments Are Almost There!</h2>
          <p>The apartments you viewed are getting close to unlocking group discounts. Don't miss your chance to save!</p>
          <div style="background: #fff3cd; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #ffeaa7;">
            <h3 style="color: #856404; margin-top: 0;">⏰ Limited Time Opportunity</h3>
            <p>Join other students and help unlock discounts for everyone. The sooner you pledge, the bigger the savings!</p>
          </div>
          <p><a href="#" style="background: #007AFF; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block;">View Available Apartments</a></p>
        </div>
      `,
      text: 'Don\'t miss out! The apartments you viewed are close to unlocking group discounts. Pledge now to save more!'
    };
  }

  /**
   * Create generic email template
   */
  private createGenericTemplate(payload: NotificationPayload): EmailTemplate {
    return {
      subject: payload.title,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>${payload.title}</h2>
          <p>${payload.message}</p>
        </div>
      `,
      text: payload.message
    };
  }

  /**
   * Get managers for notification (simplified - in real app, filter by property ownership)
   */
  private async getManagersForNotification(): Promise<any[]> {
    try {
      // TODO: Implement proper manager filtering based on property ownership
      const { data: managers, error } = await supabase
        .from('students')
        .select('*')
        .eq('role', 'manager');

      if (error) throw error;
      return managers || [];
    } catch (error) {
      console.error('Error getting managers:', error);
      return [];
    }
  }

  /**
   * Get students who pledged to a specific floor plan
   */
  private async getPledgedStudents(floor_plan_id: string): Promise<any[]> {
    try {
      const { data: pledges, error } = await supabase
        .from('pledges')
        .select(`
          student_id,
          students (
            id,
            email,
            full_name
          )
        `)
        .eq('floor_plan_id', floor_plan_id)
        .eq('status', 'active');

      if (error) throw error;

      return pledges?.map(pledge => pledge.students).filter(Boolean) || [];
    } catch (error) {
      console.error('Error getting pledged students:', error);
      return [];
    }
  }
}

export const notificationService = NotificationService.getInstance();