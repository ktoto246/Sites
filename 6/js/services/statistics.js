import { localDay } from "./requests.js";

export function activity(requests) {
  const today = localDay();
  return {
    new: requests.filter(request => request.status === "new").length,
    active: requests.filter(request => ["new", "working", "offered", "reserved", "partial"].includes(request.status)).length,
    offered: requests.filter(request => request.status === "offered" &&
      (request.offer.validUntil || request.offer.date) >= today).length,
    shipped: requests.reduce((sum, request) => sum + request.shipped, 0)
  };
}

export function movementByProduct(products, lots, events, since) {
  const productByLot = new Map(lots.map(lot => [lot.id, lot.product]));
  const day = since ? localDay(new Date(since)) : "";
  return products.map(product => {
    const matching = events.filter(event => productByLot.get(event.lot) === product.id &&
      (event.waybillDate ? event.waybillDate >= day : event.date >= since));
    return {
      name: product.name,
      received: matching.filter(event => event.type === "receipt").reduce((sum, event) => sum + event.kg, 0),
      shipped: matching.filter(event => event.type === "ship").reduce((sum, event) => sum + event.kg, 0),
      adjusted: matching.filter(event => event.type === "adjust").reduce((sum, event) => sum + event.kg, 0)
    };
  });
}

