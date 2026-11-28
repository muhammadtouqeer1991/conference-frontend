import { formatMinorMoney } from "@/services/money";

export default function CorporateBillDetails({ bill }) {
  const money = (amount) => formatMinorMoney(amount, bill.currency);
  return <><h3>{bill.company_name} / {bill.invoice_number}</h3>
    <p>{bill.conference_name} / {bill.group_reference} / <strong>{bill.status}</strong></p>
    <p>Issued {new Date(bill.issued_at).toLocaleString()} / Total <strong>{money(bill.total_minor)}</strong></p>
    <details className="mb-3"><summary>{bill.items.length} linked delegate invoices</summary><ul>{bill.items.map((item) => <li key={item.invoice_id}>{item.attendee_name} / {item.registration_number} / {item.invoice_number} / {money(item.amount_minor)} / {item.status}</li>)}</ul></details>
    {bill.transactions.map((transaction) => <p key={transaction.id}>{transaction.kind}: {money(transaction.amount_minor)} / {transaction.method} / {transaction.reference} / {new Date(transaction.recorded_at).toLocaleString()}</p>)}
  </>;
}
