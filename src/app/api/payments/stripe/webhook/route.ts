import { NextRequest, NextResponse } from "next/server";
import { StripePaymentProvider } from "@/features/payments/adapters";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";
  if (!new StripePaymentProvider().verifyWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  const event = JSON.parse(rawBody) as {
    type?: string;
    data?: { object?: { id?: string; payment_status?: string } };
  };
  if (event.type === "checkout.session.completed") {
    const sessionId = event.data?.object?.id;
    if (sessionId) {
      await prisma.payment.updateMany({
        where: { provider: "stripe", providerPaymentId: sessionId },
        data: { status: PaymentStatus.SUCCEEDED },
      });
      const payments = await prisma.payment.findMany({
        where: { provider: "stripe", providerPaymentId: sessionId },
        select: { registrationId: true },
      });
      if (payments[0]) {
        await prisma.registration.update({
          where: { id: payments[0].registrationId },
          data: { status: "CONFIRMED" },
        });
      }
    }
  }
  return NextResponse.json({ received: true });
}
