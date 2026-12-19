// F1: freelancer is the merchant on own Cashfree account (standard 1.95% + 18% GST, no split fee).
// WorkHive's 10% commission (TEST ASSUMPTION) is billed to the freelancer and paid into WorkHive's own Cashfree MID (1.95% + GST).
const r2 = x => Math.round(x * 100) / 100;
for (const P of [500, 1000, 2500, 5000, 10000]) {
  const fee = r2(P * 0.0195), gst = r2(fee * 0.18), prov = r2(fee + gst);
  const comm = r2(P * 0.10);
  const cfee = r2(comm * 0.0195), cgst = r2(cfee * 0.18), cprov = r2(cfee + cgst);
  console.log(`| ${P} | ${P.toFixed(2)} | ${fee.toFixed(2)} | ${gst.toFixed(2)} | ${comm.toFixed(2)} | ${cprov.toFixed(2)} | ${r2(comm - cprov).toFixed(2)} | ${r2(P - prov - comm).toFixed(2)} |`);
}
