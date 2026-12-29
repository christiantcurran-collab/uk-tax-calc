(() => {
    'use strict';

    // Price the payment over the remaining term, then value the balance
    // after the fixed period using the same rate and unrounded payment.
    function calculateOffer(loan, years, months, rate, fee) {
        const term = years * 12;
        const monthlyRate = rate / 1200;
        const annuity = count => monthlyRate === 0
            ? count
            : -Math.expm1(-count * Math.log1p(monthlyRate)) / monthlyRate;
        const monthly = loan / annuity(term);
        const balance = Math.min(loan, monthly * annuity(term - months));
        const capital = loan - balance;
        // Direct calculation avoids cancellation at half-penny boundaries
        // when the comparison covers only the first instalment.
        const interest = months === 1 ? loan * rate / 1200
            : monthlyRate === 0 ? 0 : Math.max(0, monthly * months - capital);
        // Compare the same rounded interest and fees shown in the table.
        const interestPence = Math.round(interest * 100);
        const costPence = interestPence + Math.round(fee * 100);
        return { monthly, capital, balance, interest: interestPence / 100, fee, costPence };
    }

    const byId = id => document.getElementById(id);
    const form = byId('offers-form');
    const number = id => byId(id).valueAsNumber;
    const format = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
    const money = value => format.format(value);
    const put = (id, text) => { byId(id).textContent = text; };

    function render() {
        const months = number('months');
        const loan = number('loan');
        const years = number('years');
        const offer = key => calculateOffer(loan, years, months, number('rate-' + key), number('fee-' + key));
        const a = offer('a');
        const b = offer('b');
        for (const [key, values] of [['a', a], ['b', b]]) {
            for (const field of ['monthly', 'capital', 'balance', 'interest']) {
                put(field + '-' + key, money(values[field]));
            }
            put('fee-total-' + key, money(values.fee));
            put('cost-' + key, money(values.costPence / 100));
        }

        const example = Array.from(form.querySelectorAll('input')).every(input =>
            input.valueAsNumber === Number(input.defaultValue));
        const period = months === 1 ? '1 month' : months + ' months';
        put('comparison-title', (example ? 'Example' : 'Comparison') + ' over ' + period);

        const difference = a.costPence - b.costPence;
        put('headline', difference === 0
            ? 'Both offers cost the same'
            : 'Offer ' + (difference < 0 ? 'A' : 'B') + ' costs ' + money(Math.abs(difference) / 100) + ' less');

        const saving = Math.round(a.interest * 100) - Math.round(b.interest * 100);
        let explanation = 'Both offers have the same interest cost.';
        if (saving !== 0) {
            const lower = saving < 0 ? 'A' : 'B';
            const extraFee = (saving < 0 ? a.fee - b.fee : b.fee - a.fee);
            explanation = 'Offer ' + lower + ' saves ' + money(Math.abs(saving) / 100) + ' in interest.';
            if (extraFee !== 0) {
                explanation += ' Its upfront fees are ' + money(Math.abs(extraFee)) + (extraFee > 0 ? ' higher.' : ' lower.');
            }
        }
        put('explanation', explanation);
        byId('breakdown').hidden = false;
    }

    function validatePeriod() {
        byId('months').setCustomValidity(number('months') > number('years') * 12
            ? 'The fixed period cannot be longer than the mortgage term. Enter the period in months.'
            : '');
    }

    form.addEventListener('input', () => {
        validatePeriod();
        if (byId('breakdown').hidden) return;
        byId('breakdown').hidden = true;
        put('comparison-title', 'Cost over the fixed period');
        put('headline', '');
        put('explanation', 'Select “Compare offers” to update the results.');
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
        validatePeriod();
        if (!form.reportValidity()) return;
        render();
        byId('comparison').focus();
    });

    function initialise() {
        validatePeriod();
        if (form.checkValidity()) render();
    }

    // The browser restores the fields after dispatching the reset event.
    form.addEventListener('reset', () => setTimeout(initialise, 0));
    initialise();
})();
