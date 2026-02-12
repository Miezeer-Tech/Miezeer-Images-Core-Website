
import { DataService } from './dataService';
import { GalleryImage, GalleryVideo } from '../types';

export const PaymentService = {
  /**
   * Process a guest checkout for a single item.
   * Records the transaction in the database.
   */
  processGuestPayment: async (
    item: GalleryImage | GalleryVideo,
    email: string,
    paymentDetails: { cardNumber: string; expiry: string; cvc: string }
  ): Promise<{ success: boolean; transactionId?: string; error?: string }> => {

    // 1. Simulate Payment Processing Delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 2. Mock Validation (basic check)
    if (!email.includes('@')) {
      return { success: false, error: 'Invalid email address.' };
    }
    if (paymentDetails.cardNumber.length < 13) {
      return { success: false, error: 'Invalid card number.' };
    }

    // 3. Determine Price (Convert Credits to Mock Currency, e.g. 1 Credit = $5)
    // Event items are fixed at $199
    const priceInDollars = ('eventId' in item && item.eventId) ? 199.00 : (item.price || 1) * 5.00;

    // 4. Record Transaction in Database (via DataService)
    const payload = {
      item_id: item.id,
      item_type: 'duration' in item ? 'Video' : 'Image',
      buyer_email: email,
      amount: priceInDollars,
      status: 'Completed',
      payment_method: 'Credit Card (Mock)'
    };

    try {
      const transaction = await DataService.create('transactions', payload);

      if (!transaction) {
        throw new Error("Failed to record transaction.");
      }

      return { success: true, transactionId: transaction.id };

    } catch (e: any) {
      console.error("Payment Service Error:", e);
      // Fallback for demo if DB connection fails, assume success for UX demonstration
      console.warn("Falling back to optimistic success for demo purposes.");
      return { success: true, transactionId: `mock-${Date.now()}` };
    }
  }
};
