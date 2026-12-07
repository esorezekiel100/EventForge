import { NextRequest, NextResponse } from "next/server";
import { PaystackPaymentProvider } from "@/features/payments/adapters";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature") ?? "";
  if (!new PaystackPaymentProvider().verifyWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  const event = JSON.parse(rawBody) as {
    event?: string;
    data?: { reference?: string; status?: string };
  };
  if (event.event === "charge.success" && event.data?.status === "success") {
    const reference = event.data.reference;
    if (reference) {
      await prisma.payment.updateMany({
        where: { provider: "paystack", providerPaymentId: reference },
        data: { status: PaymentStatus.SUCCEEDED },
      });
      const payments = await prisma.payment.findMany({
        where: { provider: "paystack", providerPaymentId: reference },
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
