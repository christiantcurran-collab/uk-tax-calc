/**
 * Expenses Guide - Interactive functionality
 * Powers the savings estimator, category cards, quiz, and FAQ
 */

document.addEventListener('DOMContentLoaded', function() {
    renderCategoryCards();
    renderQuizChecklist();
    const form = document.getElementById('savingsForm');
    form.addEventListener('submit', event => {
        event.preventDefault();
        calculateSavings();
    });
    form.addEventListener('input', () => document.getElementById('savingsResult').classList.remove('visible'));
    document.getElementById('quizChecklist').addEventListener('change', () => {
        document.getElementById('quizResult').classList.remove('visible');
    });
});

/* ========================================
   CATEGORY CARDS
   ======================================== */

function renderCategoryCards() {
    const container = document.getElementById('categoriesContainer');
    if (!container) return;

    container.innerHTML = EXPENSE_CATEGORIES.map(function(cat) {
        var claimableCount = cat.claimableExamples.length;

        // Build claimable items
        var claimableItems = cat.claimableExamples.map(function(ex) {
            var partial = ex.partialClaim ? '<span class="partial-badge">Partial claim</span>' : '';
            return '<li>' +
                '<span class="claim-icon yes"><i class="fas fa-circle-check"></i></span>' +
                '<div class="claim-item-text"><strong>' + ex.item + '</strong>' + partial + '<br><span>' + ex.detail + '</span></div>' +
                '</li>';
        }).join('');

        // Build not-claimable items
        var notClaimableItems = cat.notClaimableExamples.map(function(ex) {
            return '<li>' +
                '<span class="claim-icon no"><i class="fas fa-circle-xmark"></i></span>' +
                '<div class="claim-item-text"><strong>' + ex.item + '</strong><br><span>' + ex.detail + '</span></div>' +
                '</li>';
        }).join('');

        // Build tips
        var tipsHtml = '';
        if (cat.tips && cat.tips.length > 0) {
            tipsHtml = '<div class="tips-section"><h4><i class="fas fa-lightbulb"></i> Tips</h4><ul>' +
                cat.tips.map(function(tip) { return '<li>' + tip + '</li>'; }).join('') +
                '</ul></div>';
        }

        // Build simplified expense option
        var simplifiedHtml = '';
        if (cat.simplifiedExpenseOption) {
            var ratesHtml = cat.simplifiedExpenseOption.rates.map(function(r) {
                return '<div class="simplified-rate"><span class="condition">' + r.condition + '</span><span class="amount">' + r.amount + '</span></div>';
            }).join('');
            simplifiedHtml = '<div class="simplified-box"><h4><i class="fas fa-bolt"></i> Simplified Expense Option</h4>' +
                '<p style="font-size:0.88rem;color:#555;margin-bottom:0.5rem;">' + cat.simplifiedExpenseOption.description + '</p>' +
                '<div class="simplified-rates">' + ratesHtml + '</div></div>';
        }

        return '<details class="category-card" id="card-' + cat.id + '">' +
            '<summary class="category-card-header">' +
                '<div class="category-icon"><i class="fas ' + cat.icon + '"></i></div>' +
                '<div class="category-header-text">' +
                    '<h3>' + cat.name + '</h3>' +
                    '<span class="hmrc-tag">SA103: ' + cat.hmrcCategory + '</span>' +
                '</div>' +
                '<span class="category-count">' + claimableCount + ' examples</span>' +
                '<span class="category-toggle"><i class="fas fa-chevron-down"></i></span>' +
            '</summary>' +
            '<div class="category-card-body">' +
                '<div class="category-card-content">' +
                    '<p class="category-description">' + cat.description + '</p>' +
                    '<div class="claim-section">' +
                        '<div class="claim-section-title claimable"><i class="fas fa-circle-check"></i> You CAN Claim</div>' +
                        '<ul class="claim-list">' + claimableItems + '</ul>' +
                    '</div>' +
                    '<div class="claim-section">' +
                        '<div class="claim-section-title not-claimable"><i class="fas fa-circle-xmark"></i> You CANNOT Claim</div>' +
                        '<ul class="claim-list">' + notClaimableItems + '</ul>' +
                    '</div>' +
                    simplifiedHtml +
                    tipsHtml +
                    '<a href="expenses/' + cat.id + '.html" class="category-deep-link">Read full ' + cat.name + ' guide <i class="fas fa-arrow-right"></i></a>' +
                '</div>' +
            '</div>' +
        '</details>';
    }).join('');
}

// 2025/26 sole trader, no other income. Thresholds follow HMRC's historic
// rates tables. Income tax bands apply after the personal allowance.
// Class 4 always uses profit before the personal allowance.
function soleTraderTax(profit, scotland) {
    const allowance = Math.max(0, 12570 - Math.max(0, profit - 100000) / 2);
    const taxable = Math.max(0, profit - allowance);
    const bands = scotland
        ? [[2827, .19], [14921, .20], [31092, .21], [62430, .42], [125140, .45], [Infinity, .48]]
        : [[37700, .20], [125140, .40], [Infinity, .45]];
    let tax = 0;
    let start = 0;
    for (const [end, rate] of bands) {
        tax += Math.max(0, Math.min(taxable, end) - start) * rate;
        start = end;
        if (taxable <= end) break;
    }
    const ni = Math.max(0, Math.min(profit, 50270) - 12570) * .06 + Math.max(0, profit - 50270) * .02;
    return { tax, ni, total: tax + ni };
}

function calculateSavings() {
    const form = document.getElementById('savingsForm');
    if (!form.reportValidity()) return;
    const turnover = document.getElementById('incomeInput').valueAsNumber;
    const costs = document.getElementById('expensesInput').valueAsNumber;
    const scotland = document.getElementById('taxRegion').value === 'scotland';
    const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
    const before = soleTraderTax(turnover, scotland);
    const after = soleTraderTax(Math.max(0, turnover - costs), scotland);
    const alternative = soleTraderTax(Math.max(0, turnover - 1000), scotland);
    const difference = Math.round((alternative.total - after.total) * 100);

    document.getElementById('savingsAmount').textContent = money.format(before.total - after.total) + ' estimated saving';
    document.getElementById('savingsDetail').textContent =
        'Compared with no deduction, you save ' + money.format(before.tax - after.tax) + ' in Income Tax and ' +
        money.format(before.ni - after.ni) + ' in Class 4 National Insurance.' +
        (costs > turnover ? ' Your costs exceed sales. This estimate treats the loss as zero profit.' : '');
    document.getElementById('allowanceDetail').textContent = difference === 0
        ? 'If you qualify, the trading allowance gives the same estimated bill.'
        : 'If you qualify for the trading allowance of up to £1,000, using it instead of actual expenses would ' +
          (difference < 0 ? 'reduce' : 'increase') + ' your estimated bill by ' + money.format(Math.abs(difference) / 100) + '.';
    document.getElementById('savingsResult').classList.add('visible');
}

function renderQuizChecklist() {
    var container = document.getElementById('quizChecklist');
    if (!container) return;

    container.innerHTML = EXPENSE_CATEGORIES.map(function(cat) {
        return '<li><input type="checkbox" id="quiz-' + cat.id + '" value="' + cat.id + '"><label for="quiz-' + cat.id + '">' + cat.name + '</label></li>';
    }).join('');
}

function checkQuiz() {
    const remaining = EXPENSE_CATEGORIES.filter(cat => !document.getElementById('quiz-' + cat.id).checked);
    document.getElementById('missingCount').textContent = remaining.length;
    document.getElementById('missingText').textContent = remaining.length
        ? (remaining.length === 1 ? 'category' : 'categories') + ' left to review. ' + remaining.map(cat => cat.name).join(' · ')
        : 'You have reviewed every category.';
    document.getElementById('checklistHint').textContent =
        'Include only eligible business costs. Count each expense once, even if it appears in more than one category.';
    document.getElementById('quizResult').classList.add('visible');
}
