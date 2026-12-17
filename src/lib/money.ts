const fmt = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
/** All platform money is Nigerian naira. */
export const ngn = (n: number) => fmt.format(n);
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
/** Short form for chart axes, such as N1.2M. */
export const ngnCompact = (n: number) => `₦${compact.format(n)}`;
