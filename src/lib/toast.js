export function showToast(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('payroll:toast', { detail: { message, type } }))
}
