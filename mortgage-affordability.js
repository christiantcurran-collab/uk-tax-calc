// Multiples give illustrations only. All three inputs are in pounds.
function mortgageScenario(income, deposit, multiple) {
    const loan = income * multiple;
    const price = loan + deposit;
    return { loan, price, ltv: loan / price };
}

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('affordabilityForm');
    const results = document.getElementById('results');
    const title = document.getElementById('resultTitle');
    const basis = document.getElementById('resultBasis');
    const note = document.getElementById('resultNote');
    const breakdown = document.getElementById('scenarioBreakdown');
    const error = document.getElementById('incomeError');
    const first = document.getElementById('yourIncome');
    const second = document.getElementById('partnerIncome');
    const depositField = document.getElementById('deposit');
    const depositNote = note.textContent;
    const pounds = new Intl.NumberFormat('en-GB', {
        style: 'currency', currency: 'GBP', maximumFractionDigits: 0, minimumFractionDigits: 0
    });
    const pct = new Intl.NumberFormat('en-GB', {
        style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1
    });

    function calculate(moveFocus) {
        const income = first.valueAsNumber + (second.valueAsNumber || 0);
        const deposit = depositField.valueAsNumber || 0;
        if (income <= 0 || !Number.isFinite(income * 5.5 + deposit)) {
            error.textContent = 'Enter a positive annual household income and check the amounts.';
            first.focus();
            return;
        }
        error.textContent = '';
        title.textContent = 'Your mortgage examples';
        basis.textContent = pounds.format(income) + ' annual household income'
            + (deposit ? ' and a ' + pounds.format(deposit) + ' deposit.' : '.');
        for (const cell of results.querySelectorAll('.with-deposit')) {
            cell.hidden = !deposit;
        }
        for (const row of results.querySelectorAll('tr[data-multiple]')) {
            const { loan, price, ltv } = mortgageScenario(income, deposit, Number(row.dataset.multiple));
            row.cells[1].textContent = pounds.format(loan);
            row.cells[2].textContent = deposit ? pounds.format(price) : '';
            row.cells[3].textContent = deposit ? pct.format(ltv) : '';
        }
        note.textContent = deposit ? depositNote
            : 'Loans round to the nearest pound. Add a deposit to see home prices and loan-to-value ratios.';
        breakdown.hidden = false;
        if (moveFocus) {
            results.focus({ preventScroll: true });
            results.scrollIntoView({ block: 'nearest' });
        }
    }

    form.addEventListener('input', function() {
        error.textContent = '';
        if (breakdown.hidden) return;
        breakdown.hidden = true;
        title.textContent = 'Mortgage examples';
        basis.textContent = 'Select “Calculate mortgage amounts” to see the figures for your household.';
    });
    form.addEventListener('submit', function(event) {
        event.preventDefault();
        calculate(true);
    });

    // Retain existing links. Values entered here never go into an outgoing URL.
    const passedIncome = new URLSearchParams(window.location.hash.slice(1)).get('income')
        || new URLSearchParams(window.location.search).get('income');
    if (/^\d{1,10}(?:\.\d{1,2})?$/.test(passedIncome) && Number(passedIncome) > 0) {
        first.value = passedIncome;
        if (form.checkValidity()) calculate(false);
    }
});
