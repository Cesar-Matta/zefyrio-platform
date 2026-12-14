// Wind is shown in knots everywhere in the app.
// All sources give km/h (or m/s), and the GO/NO-GO limits are kept in km/h,
// so values are converted only at the moment they are shown.
export const KMH_PER_KT = 1.852;

export const kmhToKt = (kmh: number): number => kmh / KMH_PER_KT;

/** Rounded knots for display, e.g. 30 km/h -> 16. */
export const kt = (kmh: number): number => Math.round(kmh / KMH_PER_KT);
