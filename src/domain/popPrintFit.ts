/** Fit the entire measured sheet, reserving a small rounding buffer. */
export function popPrintScale(contentWidth:number,contentHeight:number,availableWidth:number,availableHeight:number) {
 if (![contentWidth,contentHeight,availableWidth,availableHeight].every(n=>Number.isFinite(n)&&n>0)) return 1
 return Math.min(1,(availableWidth-2)/contentWidth,(availableHeight-2)/contentHeight)
}
