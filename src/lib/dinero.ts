/**
 * Importe para mostrar al cliente: 3,500.00 en vez de 3500.00. Se mantiene el
 * punto decimal que ya usaba toda la tienda y se añade la coma de los miles,
 * que es como se escriben los precios en dólares en Cuba.
 */
const FMT = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const usd = (n: unknown) => FMT.format(Number(n) || 0);
