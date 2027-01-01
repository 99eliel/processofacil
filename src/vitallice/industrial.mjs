// Pure V2 business rules. Existing stored times are not recalculated automatically.
export const clone = value => JSON.parse(JSON.stringify(value));
export function observations(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').trim().split(/[\s;]+/);
  return parts.map(x => Number(String(x).replace(',', '.'))).filter(x => Number.isFinite(x) && x > 0);
}
export function timeStudy(value, filter, allowance = filter) {
  const samples = observations(value);
  const validRate = x => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!samples.length || !validRate(filter) || !validRate(allowance)) return {samples,accepted:[],rejected:samples,mean:0,standard:0};
  const mean = samples.reduce((a,b)=>a+b,0)/samples.length;
  // Zero disables rejection. Boundaries are inclusive.
  const accepted = samples.filter(x => filter === 0 || Math.abs(x-mean) <= mean*filter + 1e-9);
  const rejected = samples.filter(x => !accepted.includes(x));
  const standard = accepted.length ? accepted.reduce((a,b)=>a+b,0)/accepted.length/60*(1+allowance) : 0;
  return {samples,accepted,rejected,mean,standard};
}
export function makeOrderSnapshot(product) {
  if (!product?.id) throw Error('Ficha técnica não encontrada.');
  const {id,ref,desc,versao,status,upd,fotoUrl,fotoData,ops=[],mats=[],maquinas=[],agulhas=[],grade,tamBase,tecido,corte,qualidade} = product;
  return clone({id,ref,desc,versao,status,sourceUpdatedAt:upd,fotoUrl,fotoData,ops,mats,maquinas,agulhas,grade,tamBase,tecido,corte,qualidade});
}
export function productForOrder(order, liveProduct) { return order?.fichaSnapshot || liveProduct; }
export function positiveQuantity(q) {return Number.isSafeInteger(Number(q)) && Number(q)>0;}
export function nextOrderNumber(counter, observed) {
  const n = Math.max(0, Number(counter)||0, Number(observed)||0)+1;
  if(!Number.isSafeInteger(n)||n>999999) throw Error('Limite da numeração de OP atingido.');
  return n;
}
export function effectiveCapacity(people, minutes, efficiency) {
  const p=Number(people), m=Number(minutes), e=Number(efficiency);
  return Number.isFinite(p)&&Number.isFinite(m)&&Number.isFinite(e)&&p>0&&m>0&&e>0&&e<=1?p*m*e:0;
}
export function operationRemaining(order,operation,entries) {
  const quantity = Math.max(0,Number(order.qtd)||0);
  const done = entries.filter(a=>a.op===order.id&&!a.estornado&&(!a.selo||Number(a.seq)===Number(operation.seq))).reduce((s,a)=>s+Math.max(0,Number(a.pecas)||0),0);
  return Math.max(0,quantity-done);
}
