import { createHmac } from "node:crypto";

export type PaymentIntent = {
  provider: "stripe" | "paystack" | "none";
  providerPaymentId: string | null;
  checkoutUrl: string | null;
  status: "PENDING" | "SUCCEEDED";
};

export interface PaymentProvider {
  create(input: {
    amountMinor: number;
    currency: string;
    description: string;
    callbackUrl: string;
  }): Promise<PaymentIntent>;
  verify(providerPaymentId: string): Promise<"SUCCEEDED" | "FAILED" | "PENDING">;
  refund(providerPaymentId: string, amountMinor: number): Promise<boolean>;
  verifyWebhook(rawBody: string, signature: string): boolean;
}

export function verifyHmac(secret: string, rawBody: string, signature: string) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return expected === signature;
}
