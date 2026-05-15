# Invoices and Proration

## Invoices

FlowDesk bills recurring subscriptions to the payment method on file. Invoices are available in **Workspace Settings > Billing > Invoices** for admins with billing access. Each invoice lists:

- Subscription period
- Line items (seats, add-ons)
- Taxes where applicable
- Amount charged and payment status

You can download PDF copies for accounting. Invoice numbers are unique per FlowDesk billing account.

## Proration

When you add seats or upgrade mid-cycle, FlowDesk calculates a **prorated** charge for the remainder of the current billing period. When you remove seats or downgrade, you may receive **prorated credits** applied to the next invoice, depending on your plan terms.

Proration uses daily granularity unless your contract specifies otherwise (Enterprise).

## Payment failures

If a charge fails, FlowDesk retries according to the dunning schedule. Admins receive email notifications. Continued failure may result in read-only mode until payment is updated.
