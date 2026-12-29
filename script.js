// Annual estimates for an employee with one job and a standard allowance.
// HMRC rates-and-thresholds-for-employers tables for each year linked in the page.
// Each boundary is TAXABLE pay after the allowance. The top band begins
// above £125,140 of taxable pay, even once the entire allowance has tapered.
const EMPLOYEE_YEARS = {
    '2024/25': {
        scottishBands: [2306, 13991],
        loans: { plan1: 24990, plan2: 27295, plan4: 31395, postgrad: 21000 }
    },
    '2025/26': {
        scottishBands: [2827, 14921],
        loans: { plan1: 26065, plan2: 28470, plan4: 32745, postgrad: 21000 }
    },
    '2026/27': {
        scottishBands: [3967, 16956],
        loans: { plan1: 26900, plan2: 29385, plan4: 33795, plan5: 25000, postgrad: 21000 }
    }
};

const money = new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'GBP', maximumFractionDigits: 0, minimumFractionDigits: 0
});

function formatCurrency(amount) {
    return money.format(amount);
}

function roundPence(amount) {
    return Math.round(amount * 100) / 100;
}

function calculatePersonalAllowance(income) {
    return Math.max(0, 12570 - Math.max(0, income - 100000) / 2);
}

function calculateIncomeTax(income, taxYear, isScotland = false) {
    const [starter, basic] = EMPLOYEE_YEARS[taxYear].scottishBands;
    const bands = isScotland
        ? [[starter, 0.19], [basic, 0.20], [31092, 0.21], [62430, 0.42], [125140, 0.45], [Infinity, 0.48]]
        : [[37700, 0.20], [125140, 0.40], [Infinity, 0.45]];
    const taxable = Math.max(0, income - calculatePersonalAllowance(income));
    let tax = 0;
    let lower = 0;
    for (const [upper, rate] of bands) {
        tax += (Math.min(taxable, upper) - lower) * rate;
        if (taxable <= upper) break;
        lower = upper;
    }
    return roundPence(tax);
}

function calculateNationalInsurance(income, taxYear, ageGroup) {
    // Standard Class 1 rates are identical for all three supported years.
    if (ageGroup === 'reached') return 0;
    return roundPence(Math.max(0, Math.min(income, 50270) - 12570) * 0.08
        + Math.max(0, income - 50270) * 0.02);
}

function loanRate(plan) {
    return plan === 'postgrad' ? 0.06 : 0.09;
}

function calculateStudentLoanRepayment(income, plan, taxYear) {
    const threshold = EMPLOYEE_YEARS[taxYear].loans[plan];
    if (threshold === undefined) return 0;
    return roundPence(Math.max(0, income - threshold) * loanRate(plan));
}

// Calculate net pay
function calculateNetPay(formData) {
    const {
        salary,
        bonus,
        isScotland,
        taxYear,
        ageGroup,
        hasPension,
        pensionType,
        pensionPercentage,
        pensionAmount,
        hasChildcareVouchers,
        childcareVouchersAmount,
        studentLoanPlan
    } = formData;
    
    // Salary is always annual now, add bonus
    const annualGrossSalary = roundPence(salary + bonus);
    
    // Calculate annual pension contribution
    let annualPensionContribution = 0;
    if (hasPension) {
        if (pensionType === 'percentage') {
            annualPensionContribution = (annualGrossSalary * pensionPercentage) / 100;
        } else {
            annualPensionContribution = pensionAmount * 12;
        }
        annualPensionContribution = roundPence(annualPensionContribution);
    }
    
    // Calculate annual childcare vouchers (salary sacrifice)
    let annualChildcareVouchers = 0;
    if (hasChildcareVouchers) {
        annualChildcareVouchers = childcareVouchersAmount * 12;
    }
    
    // Calculate adjusted gross salary (after salary sacrifice: pension + childcare vouchers)
    const adjustedGrossSalary = roundPence(annualGrossSalary - annualPensionContribution - annualChildcareVouchers);
    
    // Calculate deductions
    const incomeTax = calculateIncomeTax(adjustedGrossSalary, taxYear, isScotland);
    const nationalInsurance = calculateNationalInsurance(adjustedGrossSalary, taxYear, ageGroup);
    const studentLoanRepayment = calculateStudentLoanRepayment(adjustedGrossSalary, studentLoanPlan, taxYear);
    
    // Calculate net pay
    const annualNetPay = roundPence(adjustedGrossSalary - incomeTax - nationalInsurance - studentLoanRepayment);
    
    return {
        annualGross: annualGrossSalary,
        pensionContribution: annualPensionContribution,
        childcareVouchers: annualChildcareVouchers,
        adjustedGross: adjustedGrossSalary,
        incomeTax: incomeTax,
        nationalInsurance: nationalInsurance,
        studentLoanRepayment: studentLoanRepayment,
        annualNet: annualNetPay,
        monthlyGross: annualGrossSalary / 12,
        monthlyNet: annualNetPay / 12
    };
}

// Display results
function displayResults(results, isAnnual, hasPension, hasChildcareVouchers, hasStudentLoan) {
    const resultsSection = document.getElementById('results');
    resultsSection.style.display = 'block';
    
    // Update net pay display
    const periodText = isAnnual ? 'per year' : 'per month';
    const displayAmount = isAnnual ? results.annualNet : results.monthlyNet;
    
    document.getElementById('netPayAmount').textContent = formatCurrency(displayAmount);
    document.getElementById('netPayPeriod').textContent = periodText;
    
    // Populate the table breakdown
    document.getElementById('tableGrossAnnual').textContent = formatCurrency(results.annualGross);
    document.getElementById('tableGrossMonthly').textContent = formatCurrency(results.monthlyGross);
    document.getElementById('tableGrossWeekly').textContent = formatCurrency(results.annualGross / 52);
    
    const tablePensionRow = document.getElementById('tablePensionRow');
    const tableChildcareRow = document.getElementById('tableChildcareRow');
    const tableAdjustedRow = document.getElementById('tableAdjustedRow');
    
    // Show/hide pension row
    if (hasPension && results.pensionContribution > 0) {
        tablePensionRow.style.display = 'table-row';
        document.getElementById('tablePensionAnnual').textContent = '-' + formatCurrency(results.pensionContribution);
        document.getElementById('tablePensionMonthly').textContent = '-' + formatCurrency(results.pensionContribution / 12);
        document.getElementById('tablePensionWeekly').textContent = '-' + formatCurrency(results.pensionContribution / 52);
    } else {
        tablePensionRow.style.display = 'none';
    }
    
    // Show/hide childcare vouchers row
    if (hasChildcareVouchers && results.childcareVouchers > 0) {
        tableChildcareRow.style.display = 'table-row';
        document.getElementById('tableChildcareAnnual').textContent = '-' + formatCurrency(results.childcareVouchers);
        document.getElementById('tableChildcareMonthly').textContent = '-' + formatCurrency(results.childcareVouchers / 12);
        document.getElementById('tableChildcareWeekly').textContent = '-' + formatCurrency(results.childcareVouchers / 52);
    } else {
        tableChildcareRow.style.display = 'none';
    }
    
    // Always show adjusted gross row
    tableAdjustedRow.style.display = 'table-row';
    document.getElementById('tableAdjustedAnnual').innerHTML = '<strong>' + formatCurrency(results.adjustedGross) + '</strong>';
    document.getElementById('tableAdjustedMonthly').innerHTML = '<strong>' + formatCurrency(results.adjustedGross / 12) + '</strong>';
    document.getElementById('tableAdjustedWeekly').innerHTML = '<strong>' + formatCurrency(results.adjustedGross / 52) + '</strong>';
    
    document.getElementById('tableTaxAnnual').textContent = '-' + formatCurrency(results.incomeTax);
    document.getElementById('tableTaxMonthly').textContent = '-' + formatCurrency(results.incomeTax / 12);
    document.getElementById('tableTaxWeekly').textContent = '-' + formatCurrency(results.incomeTax / 52);
    
    document.getElementById('tableNIAnnual').textContent = '-' + formatCurrency(results.nationalInsurance);
    document.getElementById('tableNIMonthly').textContent = '-' + formatCurrency(results.nationalInsurance / 12);
    document.getElementById('tableNIWeekly').textContent = '-' + formatCurrency(results.nationalInsurance / 52);
    
    const tableStudentLoanRow = document.getElementById('tableStudentLoanRow');
    if (hasStudentLoan && results.studentLoanRepayment > 0) {
        tableStudentLoanRow.style.display = 'table-row';
        document.getElementById('tableStudentLoanAnnual').textContent = '-' + formatCurrency(results.studentLoanRepayment);
        document.getElementById('tableStudentLoanMonthly').textContent = '-' + formatCurrency(results.studentLoanRepayment / 12);
        document.getElementById('tableStudentLoanWeekly').textContent = '-' + formatCurrency(results.studentLoanRepayment / 52);
    } else {
        tableStudentLoanRow.style.display = 'none';
    }
    
    document.getElementById('tableNetAnnual').innerHTML = '<strong>' + formatCurrency(results.annualNet) + '</strong>';
    document.getElementById('tableNetMonthly').innerHTML = '<strong>' + formatCurrency(results.monthlyNet) + '</strong>';
    document.getElementById('tableNetWeekly').innerHTML = '<strong>' + formatCurrency(results.annualNet / 52) + '</strong>';
    
    // Show mortgage affordability quick view
    const mortgageAffordability = document.getElementById('mortgageAffordability');
    const annualIncome = results.annualGross;
    const lowEstimate = annualIncome * 4;
    const highEstimate = annualIncome * 5.5;
    
    document.getElementById('affordabilityIncome').textContent = formatCurrency(annualIncome);
    document.getElementById('affordabilityLow').textContent = formatCurrency(lowEstimate);
    document.getElementById('affordabilityHigh').textContent = formatCurrency(highEstimate);
    mortgageAffordability.style.display = 'block';
    
    document.getElementById('whatsNextSection').style.display = 'block';
}

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('salaryForm');
    // Other pages also load this script but do not contain the calculator.
    if (!form) return;
    const salaryInput = document.getElementById('salary');
    const taxYearSelect = document.getElementById('taxYear');
    const resultsSection = document.getElementById('results');
    const formError = document.getElementById('salaryError');
    const hasPension = document.getElementById('hasPension');
    const hasChildcare = document.getElementById('hasChildcareVouchers');
    const studentLoan = document.getElementById('studentLoanPlan');
    const pensionPercent = document.getElementById('pensionPercentage');
    const pensionAmount = document.getElementById('pensionAmount');
    const vouchers = document.getElementById('childcareVouchersAmount');
    const scotland = document.getElementById('isScotland');
    const pensionType = () => form.querySelector('input[name="pensionType"]:checked').value;

    function updateOptions() {
        document.getElementById('englandLabel').classList.toggle('active', !scotland.checked);
        document.getElementById('scotlandLabel').classList.toggle('active', scotland.checked);
        document.getElementById('pensionInputs').style.display = hasPension.checked ? 'block' : 'none';
        document.getElementById('pensionToggleText').textContent = hasPension.checked ? 'Yes' : 'No';
        const percentage = pensionType() === 'percentage';
        pensionPercent.disabled = !hasPension.checked || !percentage;
        pensionAmount.disabled = !hasPension.checked || percentage;
        pensionPercent.parentElement.style.display = percentage ? 'flex' : 'none';
        pensionAmount.parentElement.style.display = percentage ? 'none' : 'flex';
        vouchers.disabled = !hasChildcare.checked;
        document.getElementById('childcareVouchersInputs').style.display = hasChildcare.checked ? 'block' : 'none';
        document.getElementById('childcareToggleText').textContent = hasChildcare.checked ? 'Yes' : 'No';

        const thresholds = EMPLOYEE_YEARS[taxYearSelect.value].loans;
        const plan5 = studentLoan.querySelector('option[value="plan5"]');
        plan5.disabled = thresholds.plan5 === undefined;
        if (plan5.disabled && studentLoan.value === 'plan5') studentLoan.value = 'none';
        const threshold = thresholds[studentLoan.value];
        document.getElementById('studentLoanInfo').style.display = threshold ? 'block' : 'none';
        document.getElementById('studentLoanText').textContent = threshold
            ? `${Math.round(100 * loanRate(studentLoan.value))}% of earnings above ${formatCurrency(threshold)} a year in ${taxYearSelect.value}.`
            : '';
    }

    form.addEventListener('change', updateOptions);
    form.addEventListener('invalid', function(event) {
        const group = event.target.closest('details');
        if (group) group.open = true;
    }, true);
    form.addEventListener('input', function() {
        resultsSection.style.display = 'none';
        formError.textContent = '';
    });

    function showEstimate(auto = false) {
        const results = calculateNetPay({
            salary: salaryInput.valueAsNumber,
            bonus: document.getElementById('bonus').valueAsNumber || 0,
            isScotland: scotland.checked,
            taxYear: taxYearSelect.value,
            ageGroup: document.getElementById('ageGroup').value,
            hasPension: hasPension.checked,
            pensionType: pensionType(),
            pensionPercentage: pensionPercent.valueAsNumber || 0,
            pensionAmount: pensionAmount.valueAsNumber || 0,
            hasChildcareVouchers: hasChildcare.checked,
            childcareVouchersAmount: vouchers.valueAsNumber || 0,
            studentLoanPlan: studentLoan.value
        });
        if (!Number.isFinite(results.annualNet) || results.adjustedGross < 0) {
            resultsSection.style.display = 'none';
            formError.textContent = 'Check your figures. Total salary sacrifice cannot exceed your salary and bonus.';
            return;
        }
        formError.textContent = '';
        const region = scotland.checked ? 'Scotland' : 'England, Wales and Northern Ireland';
        document.getElementById('resultBasis').textContent =
            `${formatCurrency(results.annualGross)} gross · ${region} · ${taxYearSelect.value}`;
        displayResults(results, false, hasPension.checked, hasChildcare.checked, studentLoan.value !== 'none');
        if (!auto) {
            resultsSection.focus({ preventScroll: true });
            resultsSection.scrollIntoView({ block: 'start' });
        }
    }

    form.addEventListener('submit', function(event) {
        event.preventDefault();
        showEstimate();
    });

    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const raw = hash.get('salary') || query.get('salary') || query.get('amount') || '';
    const salary = raw.trim().replace(/^£/, '').replace(/,/g, '');
    const prefill = /^\d{1,10}(?:\.\d{1,2})?$/.test(salary) && Number(salary) > 0;
    if (prefill) {
        form.reset();
        salaryInput.value = salary;
    }
    updateOptions();
    if (prefill && form.checkValidity()) showEstimate(true);
});
