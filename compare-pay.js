(() => {
    const el = id => document.getElementById(id);
    const gbp = new Intl.NumberFormat('en-GB', {style:'currency',currency:'GBP'});
    const read = id => {
        const value = el(id).value.trim().replace(/^£\s*/, '');
        return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)
            ? Number(value.replaceAll(',', '')) : NaN;
    };
    function net(salary) {
        return calculateNetPay({salary, bonus:0, taxYear:'2026/27', ageGroup:'under',
            isScotland:false, studentLoanPlan:'none'}).annualNet;
    }
    function compare() {
        const before = read('beforePay'), after = read('afterPay');
        const valid = [before,after].every(n => n >= 0 && n <= 999999999);
        el('payResult').hidden = !valid;
        el('payError').textContent = valid ? '' : 'Enter two annual salaries from £0 to £999,999,999, for example 32,500.';
        if (!valid) return false;
        const a = net(before), b = net(after), diff = roundPence(b - a);
        el('changeTitle').textContent = diff < 0 ? 'Less take-home pay each month' :
            diff > 0 ? 'Extra take-home pay each month' : 'Monthly change in take-home pay';
        el('difference').textContent = gbp.format(Math.abs(diff) / 12);
        el('perYear').textContent = diff === 0 ? 'No change in annual pay' :
            gbp.format(Math.abs(diff)) + (diff > 0 ? ' more a year' : ' less a year');
        el('oldNet').textContent = gbp.format(a / 12);
        el('newNet').textContent = gbp.format(b / 12);
        return true;
    }
    el('comparePay').addEventListener('input',compare);
    el('comparePay').addEventListener('submit', event => {
        event.preventDefault();
        if (compare()) {
            el('payResult').scrollIntoView({block:'nearest'});
            if (typeof gtag === 'function') gtag('event','salary_comparison');
        }
    });
    compare();
})();
