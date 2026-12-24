// Mine-to-solar financial model: a JavaScript port of the team's generic Excel model (v12).
// Money is in Rs crore (Rs 10 million) at 2026 prices unless a name says otherwise.
// S1 = ground-mount solar, S2 = agrivoltaics, S3 = agrivoltaics + enhanced rock weathering.
// Defaults marked PLACEHOLDER are round illustrative numbers, not values from any mine. Replace them with your site's own.
(function (root) {
  const CR = 1e7;
  const DEFAULTS = {
    // Site
    mw: 50,
    land: 250 /* PLACEHOLDER */,
    mineType: 'Opencast',
    closeArea: 250 /* PLACEHOLDER: follows land */,
    closeShare: 1,
    credits: false,
    fx: 92.91,
    // Sliders
    power: 4.6,
    capex: 4.3371645,
    wacc: 0.0905,
    pvout: 1564,
    grant: 0,
    target: 0.0905,
    farmShare: 1,
    // Farm: share of cropped land, yield t/ha, price Rs/t, cost Rs/ha
    crops: [
      { name: 'Lettuce', share: 0.15, yield: 20, price: 10000, cost: 73297 },
      { name: 'Ginger', share: 0.15, yield: 12, price: 49300, cost: 191165.44 },
      { name: 'Turmeric', share: 0.15, yield: 20, price: 11550, cost: 178357 },
      { name: 'Lemongrass', share: 0.15, yield: 25, price: 5900, cost: 92010 },
      { name: 'Potato', share: 0.15, yield: 20, price: 9000, cost: 174116.7 },
    ],
    keep: 0.925,
    erwYield: 0.09,
    // Site design and generation
    densGm: 0.5,
    densAv: 0.347,
    cropShare: 0.88,
    life: 25,
    ownUse: 1,
    viaGrid: 1,
    ppa: 3.36,
    dcac: 1.21,
    aux: 0.0075,
    soiling: 0,
    degr: 0.01,
    avYield: 1,
    ef: 0.833,
    efDecl: 0.0164,
    // Costs
    avPremium: 1.341648,
    om: 5.49,
    omPremium: 0.15,
    omEsc: 0.0525,
    inverter: 0.245025,
    inverterYear: 13,
    insurance: 0,
    salvage: 0,
    grading: 200000 /* PLACEHOLDER */,
    topsoilM3: 0,
    topsoilRs: 88.11,
    lineKm: 0,
    lineRs: 26.07,
    soilTest: 1440,
    otherGrant: 0,
    // Grid delivery, duties and cess
    lossTx: 0.0223,
    lossDx: 0.03,
    bankShare: 0,
    bankCharge: 0.08,
    txCharge: 0.41,
    wheeling: 0.25,
    dutyGrid: 0.2,
    dutyOwn: 0.5,
    dutyFree: 5,
    cess: 0,
    farmEquip: 0,
    lease: 1000,
    // Rock weathering
    erwPrice: 0,
    erwOnce: 1,
    erwDose: 45,
    erwRate: 50,
    erwTheo: 0.277,
    erwReal: 0.144,
    erwTail: 0.033,
    erwRock: 1173,
    erwSpread: 4200,
    erwGrindUsd: 4.5,
    erwMrvUsd: 100,
    creditUsd: 10,
    // Finance and tax
    cpi: 0.04,
    cpiRef: 0.04,
    debt: 0.7,
    interest: 0.09125,
    tenor: 18,
    tax: 0.25168,
    taxDep: 1,
    wdv: 0.4,
    depRate: 0.0467,
    depCap: 0.9,
    depYears: 15,
    taxGroup: 0,
    // Mine closure
    closeOc: 14,
    closeUg: 2,
    closeRefund: 0.9,
    closeYears: 3,
    closeRefundYear: 5,
    // Jobs and wages
    jobsPv: 3.5,
    jobsFarm: 2,
    jCon: 0.45,
    jOm: 0.26,
    jBd: 0.18,
    jDes: 0.11,
    wageC: 202800,
    wageOm: 243672,
    wageFarm: 300,
    workDays: 250,
    jobC: 3.45,
    jobOm: 500,
    labDays: 115,
  };
  const SC = { S1: { av: 0, erw: 0 }, S2: { av: 1, erw: 0 }, S3: { av: 1, erw: 1 } };
  const N = 25;
  const years = (f) => Array.from({ length: N + 1 }, (_, t) => f(t));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  function irr(cf) {
    const f = (r) => cf.reduce((s, x, t) => s + x / (1 + r) ** t, 0);
    let a = -0.9,
      b = 1;
    if (!(f(a) * f(b) < 0)) return null;
    for (let i = 0; i < 200; i++) {
      const m = (a + b) / 2;
      if (f(a) * f(m) <= 0) b = m;
      else a = m;
    }
    return (a + b) / 2;
  }

  function scenario(p, id) {
    const { av, erw } = SC[id],
      solo = p.taxGroup === 1;
    const wReal = (1 + p.wacc) / (1 + p.cpiRef) - 1,
      tReal = (1 + p.target) / (1 + p.cpiRef) - 1;
    const omReal = (1 + p.omEsc) / (1 + p.cpi) - 1;
    const cpi = years((t) => (1 + p.cpi) ** t),
      df = years((t) => (1 + wReal) ** -t),
      dt = years((t) => (1 + tReal) ** -t);
    const land = p.mw / (av ? p.densAv : p.densGm),
      cropHa = av ? land * p.cropShare : 0;
    const kwh = p.pvout * p.dcac * (1 - p.aux) * (1 - p.soiling);
    const del = p.viaGrid ? (1 - p.lossTx) * (1 - p.lossDx) * (1 - p.bankShare * p.bankCharge) : 1;
    const sum = (f) => p.crops.reduce((s, c) => s + f(c), 0);
    const farmRev = sum((c) => c.share * c.yield * c.price) * p.keep * (1 + erw * p.erwYield);
    const farmCost = sum((c) => c.share * c.cost);
    const on = (t) => t >= 1;

    // Physical
    const gen = years((t) => (on(t) ? p.mw * kwh * (1 - p.degr) ** (t - 1) * (av ? p.avYield : 1) : 0));
    const delivered = gen.map((g) => g * p.ownUse * del),
      sold = gen.map((g) => g * (1 - p.ownUse));
    const spread = years((t) => (on(t) && erw ? (p.erwOnce ? (t === 1 ? p.erwDose : 0) : p.erwRate) : 0));
    const weathered = [0];
    let stock = 0;
    for (let t = 1; t <= N; t++) {
      const w = spread[t] * p.erwReal + stock * p.erwTail;
      weathered.push(w);
      stock += spread[t] - w;
    }
    const co2a = gen.map((g, t) => g * p.ef * (1 - p.efDecl) ** Math.max(0, t - 1));
    const co2r = weathered.map((w) => cropHa * w * p.erwTheo);

    // Investment, year 0
    const capex = (p.capex + (av ? p.avPremium : 0)) * p.mw;
    const site =
      (p.grading * land) / CR +
      (p.lineKm * p.lineRs) / 100 +
      (av ? (p.topsoilM3 * p.topsoilRs * cropHa) / CR : 0);
    const equip = av * p.farmEquip * p.farmShare,
      grant = p.grant * capex + p.otherGrant;
    const upfront = Math.max(0, capex + site + equip - grant);
    const inverter = years((t) => (t === p.inverterYear ? p.mw * p.inverter : 0));
    const invest = years((t) => (t === 0 ? upfront : inverter[t]));

    // Revenue
    const own = delivered.map((m, t) => (m * (p.power + p.dutyGrid / cpi[t]) * 1000) / CR);
    const cprice = p.credits ? p.creditUsd * p.fx : 0;
    const credit = co2a.map((c, t) => (c * cprice + co2r[t] * p.erwPrice) / CR);
    const farm = years((t) =>
      on(t) ? (cropHa * (farmRev * p.farmShare + p.lease * (1 - p.farmShare))) / CR : 0,
    );
    const other = years(
      (t) =>
        (sold[t] * p.ppa * 1000) / CR / cpi[t] + farm[t] + credit[t] + (t === p.life ? p.salvage * capex : 0),
    );

    // Operating costs
    const om = years((t) =>
      on(t)
        ? ((p.mw * p.om) / 100) * (1 + p.omPremium * av) * (1 + omReal) ** (t - 1) + capex * p.insurance
        : 0,
    );
    const grid = years(
      (t) =>
        (p.viaGrid ? (gen[t] * p.ownUse * (p.txCharge + p.wheeling) * 1000) / CR : 0) +
        (t > p.dutyFree ? (delivered[t] * p.dutyOwn * 1000) / CR / cpi[t] : 0) +
        (sold[t] * p.cess * 1000) / CR / cpi[t],
    );
    const grind = Math.round(p.erwGrindUsd * p.fx),
      mrv = p.erwMrvUsd * p.fx;
    const soil = years((t) =>
      !on(t)
        ? 0
        : (cropHa * farmCost * p.farmShare) / CR +
          (land * p.soilTest) / CR +
          (cropHa * (spread[t] * (grind + p.erwRock) + (spread[t] > 0 ? p.erwSpread : 0)) + co2r[t] * mrv) /
            CR,
    );
    const ebitda = years((t) => own[t] + other[t] - om[t] - grid[t] - soil[t]);

    // Debt cover and tax, in nominal rupees
    const pay = (upfront * p.debt * p.interest) / (1 - (1 + p.interest) ** -p.tenor);
    const cover =
      pay > 0
        ? years((t) => t)
            .filter((t) => on(t) && t <= p.tenor)
            .map((t) => (ebitda[t] * cpi[t]) / pay)
        : [];
    const dep = [0];
    let gross = upfront,
      taken = 0;
    for (let t = 1; t <= N; t++) {
      let d;
      if (p.taxDep) {
        if (t > 1) gross += invest[t - 1] * cpi[t - 1];
        d = (gross - taken) * p.wdv;
      } // spending is depreciated from the following year
      else
        d =
          (t <= p.depYears
            ? upfront * p.depRate
            : t <= p.life
              ? (upfront * (p.depCap - p.depYears * p.depRate)) / (p.life - p.depYears)
              : 0) +
          (t > p.inverterYear && t <= p.life
            ? (dot(inverter, cpi) * p.depCap) / (p.life - p.inverterYear)
            : 0);
      taken += d;
      dep.push(d);
    }
    const taxOn = (extra) => {
      // extra = Rs/kWh added to the value of power
      let loss = 0;
      return years((t) => {
        const inc = (ebitda[t] + (extra * delivered[t] * 1000) / CR) * cpi[t] - dep[t];
        if (solo) return (inc * p.tax) / cpi[t];
        const tax = Math.max(0, inc - loss) * p.tax;
        loss = Math.max(0, loss - inc);
        return tax / cpi[t];
      });
    };
    const tax = taxOn(0);

    // Mine closure
    const cc = ((p.mineType === 'Underground' ? p.closeUg : p.closeOc) * p.closeArea * p.closeShare) / 100;
    const closure = years(
      (t) =>
        (t >= 1 && t <= p.closeYears ? -cc / p.closeYears : 0) +
        (t === p.closeRefundYear ? p.closeRefund * cc : 0),
    );

    const cf = years((t) => ebitda[t] - invest[t] - tax[t] + closure[t]);
    let c = 0;
    const cum = cf.map((x) => (c += x));
    let payback = null;
    for (let t = 1; t <= N; t++)
      if (cum[t] >= 0 && cum[t - 1] < 0) {
        payback = t;
        break;
      }
    const npv = dot(cf, df),
      rate = irr(cf);

    // Value of power that gives NPV = 0 at the target return (secant search)
    const npvAt = (x) => {
      const tx = taxOn(x);
      return years((t) => ebitda[t] + (x * delivered[t] * 1000) / CR - invest[t] - tx[t] + closure[t]).reduce(
        (s, v, t) => s + v * dt[t],
        0,
      );
    };
    let x0 = 0,
      x1 = 1,
      f0 = npvAt(0),
      f1 = npvAt(1),
      be = null;
    if (f1 !== f0) {
      for (let i = 0; i < 40 && Math.abs(f1) > 1e-11 && f1 !== f0; i++) {
        const x2 = x1 - (f1 * (x1 - x0)) / (f1 - f0);
        x0 = x1;
        f0 = f1;
        x1 = x2;
        f1 = npvAt(x2);
      }
      be = p.power + x1;
    }

    const farmers = years((t) =>
      on(t) ? (cropHa * (farmRev - farmCost - p.lease) * (1 - p.farmShare)) / CR : 0,
    );
    const energy = dot(gen, df),
      jobs = p.mw * (p.jobsPv + av * p.jobsFarm);
    const a = (v) => dot(v, df);
    return {
      id,
      npv,
      irr: rate,
      npvTarget: dot(cf, dt),
      margin: rate == null ? null : rate - tReal,
      breakeven: be,
      lcoe: energy ? (((capex + a(om) + a(inverter)) / energy) * CR) / 1000 : 0,
      payback,
      dscr: cover.length ? Math.min(...cover) : null,
      upfront,
      land,
      cropHa,
      gen1: gen[1],
      npvPerHa: (npv / land) * 100,
      npvPerMw: npv / p.mw,
      npvFarmers: a(farmers),
      farmNet: (cropHa * (farmRev - farmCost)) / CR,
      co2Avoided: co2a.reduce((s, v) => s + v, 0),
      co2Removed: co2r.reduce((s, v) => s + v, 0),
      jobs,
      jobsLife:
        p.mw * p.jobC + ((p.mw * p.jobOm) / 1000) * p.life + ((cropHa * p.labDays) / p.workDays) * p.life,
      wages:
        (p.mw * p.jobsPv * (p.jCon * p.wageC + (p.jOm + p.jBd + p.jDes) * p.wageOm) +
          p.mw * av * p.jobsFarm * p.wageFarm * p.workDays) /
        CR,
      cf,
      cum,
      bridge: {
        own: a(own),
        other: a(other),
        om: -a(om),
        grid: -a(grid),
        soil: -a(soil),
        capex: -(capex + site + equip),
        grant,
        inverter: -a(inverter),
        tax: -a(tax),
        closure: a(closure),
      },
    };
  }
  const run = (p) => ({ S1: scenario(p, 'S1'), S2: scenario(p, 'S2'), S3: scenario(p, 'S3') });
  const PLACEHOLDERS = ['land', 'closeArea', 'grading'];
  const api = { DEFAULTS, PLACEHOLDERS, run, scenario };
  if (typeof module !== 'undefined') module.exports = api;
  else root.MineSolar = api;
})(this);
