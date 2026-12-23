/** Datos de la cuenta bancaria del fabricante (D-26), con las claves de la API. */
export const CUENTA_VACIA = { banco: '', cuenta_titular: '', cuenta_numero: '', cuenta_cci: '', cuenta_moneda: '', cuenta_detracciones: '' }
/** Si se escribe uno, se piden los demás (menos el CCI). La cuenta de detracciones va aparte. */
export const CUENTA_PAGOS = ['banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci', 'cuenta_moneda']
