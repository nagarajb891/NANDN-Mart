import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, RotateCcw } from 'lucide-react'
import Field from '../components/Field'
import './CustomerReturns.css'

const today = () => new Date().toISOString().slice(0, 10)
const newRequestKey = () => globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) })

export default function CustomerReturns() {
  const [eligibleInvoices, setEligibleInvoices] = useState([])
  const [returns, setReturns] = useState([])
  const [invoiceId, setInvoiceId] = useState('')
  const [quantities, setQuantities] = useState({})
  const [conditions, setConditions] = useState({})
  const [returnDate, setReturnDate] = useState(today())
  const [reason, setReason] = useState('')
  const [adjustmentType, setAdjustmentType] = useState('NONE')
  const [financialReference, setFinancialReference] = useState('')
  const [financialAmount, setFinancialAmount] = useState('')
  const [requestKey, setRequestKey] = useState(newRequestKey)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [eligibleResponse, returnResponse] = await Promise.all([
        fetch('/api/customer-returns/eligible-invoices'),
        fetch('/api/customer-returns')
      ])
      if (!eligibleResponse.ok || !returnResponse.ok) throw new Error('Could not load customer returns')
      setEligibleInvoices(await eligibleResponse.json())
      setReturns(await returnResponse.json())
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  useEffect(() => { refresh() }, [])
  const selectedInvoice = useMemo(() => eligibleInvoices.find(invoice => String(invoice.invoiceId) === invoiceId), [eligibleInvoices, invoiceId])
  const selectedLines = (selectedInvoice?.lines || []).filter(line => Number(quantities[line.invoiceLineId] || 0) > 0)

  async function submit(event) {
    event.preventDefault()
    setError(''); setMessage('')
    if (!selectedInvoice) return setError('Select an original invoice')
    if (!selectedLines.length) return setError('Enter a return quantity for at least one item')
    if (!reason.trim()) return setError('Enter a return reason')
    if (adjustmentType !== 'NONE' && (!financialReference.trim() || Number(financialAmount) <= 0)) return setError('Enter the refund or credit amount and reference')
    setSaving(true)
    try {
      const response = await fetch('/api/customer-returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: selectedInvoice.invoiceId,
          returnDate,
          reason: reason.trim(),
          financialAdjustmentType: adjustmentType,
          financialReference: adjustmentType === 'NONE' ? null : financialReference.trim(),
          financialAmount: adjustmentType === 'NONE' ? 0 : Number(financialAmount),
          requestKey,
          lines: selectedLines.map(line => ({
            originalInvoiceLineId: line.invoiceLineId,
            quantity: Number(quantities[line.invoiceLineId]),
            condition: conditions[line.invoiceLineId] || 'SALEABLE'
          }))
        })
      })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || 'Could not save customer return') }
      const created = await response.json()
      setMessage(`Return ${created.returnNumber} recorded.`)
      setInvoiceId(''); setQuantities({}); setConditions({}); setReturnDate(today()); setReason('')
      setAdjustmentType('NONE'); setFinancialReference(''); setFinancialAmount(''); setRequestKey(newRequestKey())
      await refresh()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  return <section className="content customer-returns-page">
    <div className="section-heading"><div><h2>Customer returns</h2><p>Record returned goods against an original POS invoice.</p></div><button className="secondary-btn" type="button" onClick={refresh} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {error && <div className="return-error">{error}</div>}{message && <div className="return-success">{message}</div>}
    <div className="panel return-form-panel"><div className="panel-title"><div><h3>Record a return</h3><p>Returned quantities are checked against the remaining quantity on the original invoice.</p></div></div>
      <form className="return-form" onSubmit={submit}>
        <Field label="Original invoice *"><select required value={invoiceId} onChange={event => { setInvoiceId(event.target.value); setQuantities({}); setConditions({}) }}><option value="">Select invoice</option>{eligibleInvoices.map(invoice => <option key={invoice.invoiceId} value={invoice.invoiceId}>{invoice.invoiceNumber} · {invoice.customerName} · {new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</option>)}</select></Field>
        {selectedInvoice && <div className="return-customer"><strong>Customer</strong><span>{selectedInvoice.customerName}</span><span>{selectedInvoice.customerPhone}</span></div>}
        {selectedInvoice && <div className="table-wrap return-line-table"><table><thead><tr><th>PRODUCT</th><th>SKU</th><th>UNIT</th><th>SOLD</th><th>RETURNED</th><th>ELIGIBLE</th><th>RETURN QTY</th><th>CONDITION</th></tr></thead><tbody>{selectedInvoice.lines.map(line => <tr key={line.invoiceLineId}><td><b>{line.productName}</b></td><td>{line.sku || '—'}</td><td>{line.unitName || line.baseUnit}</td><td>{line.soldQuantity}</td><td>{line.returnedQuantity}</td><td>{line.eligibleQuantity}</td><td><input aria-label={`Return quantity for ${line.productName}`} type="number" min="0" max={line.eligibleQuantity} step="0.001" value={quantities[line.invoiceLineId] || ''} onChange={event => setQuantities(current => ({ ...current, [line.invoiceLineId]: event.target.value }))}/></td><td><select aria-label={`Condition for ${line.productName}`} value={conditions[line.invoiceLineId] || 'SALEABLE'} onChange={event => setConditions(current => ({ ...current, [line.invoiceLineId]: event.target.value }))}><option value="SALEABLE">Saleable / Good</option><option value="DAMAGED">Damaged</option><option value="QUARANTINE">Unsellable / Quarantine</option></select></td></tr>)}</tbody></table></div>}
        <div className="return-form-grid"><Field label="Return date *"><input required type="date" value={returnDate} onChange={event => setReturnDate(event.target.value)}/></Field><Field label="Return reason *"><input required maxLength="300" value={reason} onChange={event => setReason(event.target.value)} placeholder="Reason for return"/></Field><Field label="Refund / credit adjustment"><select value={adjustmentType} onChange={event => setAdjustmentType(event.target.value)}><option value="NONE">No financial adjustment</option><option value="REFUND">Refund</option><option value="CREDIT">Customer credit</option></select></Field>{adjustmentType !== 'NONE' && <><Field label="Adjustment amount (₹) *"><input required type="number" min="0.01" step="0.01" value={financialAmount} onChange={event => setFinancialAmount(event.target.value)}/></Field><Field label="Refund / credit reference *"><input required maxLength="100" value={financialReference} onChange={event => setFinancialReference(event.target.value)} placeholder="Payment or ledger reference"/></Field></>}</div>
        <div className="return-actions"><button className="primary-btn" type="submit" disabled={saving || !selectedInvoice}><RotateCcw size={16}/>{saving ? 'Saving return...' : 'Save customer return'}</button></div>
      </form>
    </div>
    <div className="panel"><div className="panel-title"><h3>Return history</h3></div><div className="table-wrap"><table><thead><tr><th>RETURN</th><th>DATE</th><th>INVOICE</th><th>CUSTOMER</th><th>PRODUCTS / CONDITION</th><th>REASON</th><th>FINANCIAL REFERENCE</th></tr></thead><tbody>{loading ? <tr><td colSpan="7">Loading returns...</td></tr> : returns.length === 0 ? <tr><td colSpan="7">No customer returns recorded.</td></tr> : returns.map(record => <tr key={record.id}><td><b>{record.returnNumber}</b></td><td>{record.returnDate}</td><td>{record.invoiceNumber}</td><td>{record.customerName}<small className="return-subline">{record.customerPhone}</small></td><td>{record.lines.map(line => <div key={line.originalInvoiceLineId}>{line.productName} · {line.returnedQuantity} · {line.condition}</div>)}</td><td>{record.reason}</td><td>{record.financialAdjustmentType === 'NONE' ? '—' : `${record.financialAdjustmentType} ${record.financialAmount} · ${record.financialReference}`}</td></tr>)}</tbody></table></div></div>
  </section>
}
