#!/usr/bin/env python3
"""Build the published salary guides using 2026/27 annual employee estimates.

This series covers £20,000 to £70,000. Scenarios use the standard allowance
and Class 1 employee NI. See the HMRC source linked in each guide.
"""
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import json
import re

ROOT = Path(__file__).resolve().parent
YEAR = '2026/27'
SALARIES = range(20000, 70001, 250)
SOURCE = 'https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027'


def calculate_net_pay(salary):
    if not 12570 <= salary <= 100000:
        raise ValueError("Outside the salary guide model")
    basic = Decimal(min(salary, 50270) - 12570)
    higher = Decimal(max(0, salary - 50270))
    tax = (basic * 20 + higher * 40) / 100
    ni = (basic * 8 + higher * 2) / 100
    return Decimal(salary), tax, ni, salary - tax - ni


def gbp(amount):
    return f'£{amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP):,.2f}'


def generate_page_content(salary, nav, tag):
    gross, tax, ni, net = calculate_net_pay(salary)
    monthly, weekly = net / 12, net / 52
    url = f'https://www.quidwise.co.uk/income-tax-calculator/{salary}'
    title = f'£{salary:,} after tax in {YEAR} – {gbp(monthly)} a month | QuidWise'
    description = (f'On £{salary:,} a year, take home about {gbp(monthly)} a month or {gbp(weekly)} a week '
                   f'in {YEAR}. See tax, National Insurance and the effect of a £1,000 raise.')
    crumbs = {'@context':'https://schema.org', '@type':'BreadcrumbList', 'itemListElement':[
        {'@type':'ListItem', 'position':i, 'name':label, 'item':'https://www.quidwise.co.uk/'+path}
        for i, (label, path) in enumerate([('QuidWise',''),('Income tax calculator','income-tax-calculator.html'),
            (f'£{salary:,} after tax',f'income-tax-calculator/{salary}')], 1)]}
    def row(label, amount):
        return (f'<tr><th scope="row">{label}</th><td>{gbp(amount)}</td>'
                f'<td>{gbp(amount/12)}</td><td>{gbp(amount/52)}</td></tr>')
    raise_net = calculate_net_pay(salary+1000)[-1] - net
    nearby = [v for v in (salary-1000,salary-500,salary-250,salary+250,salary+500,salary+1000)
              if v in SALARIES]
    links = ' '.join(f'<a href="/income-tax-calculator/{v}">£{v:,}</a>' for v in nearby)
    if salary > 50270:
        detail = (f'The first £12,570 is tax-free. You pay 20% on £37,700 and 40% on the final '
                  f'£{salary-50270:,}. Employee National Insurance falls from 8% to 2% on that final portion.')
    else:
        detail = (f'The first £12,570 is tax-free. On the remaining £{salary-12570:,}, '
                  'the income tax rate is 20% and the employee National Insurance rate is 8%.')
    if salary < 50270 < salary+1000:
        detail += f' A £1,000 rise would put £{salary+1000-50270:,} of the increase into the higher tax band.'
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{title}</title>
    <meta name="description" content="{description}">
    <link rel="canonical" href="{url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="QuidWise">
    <meta property="og:title" content="{title}">
    <meta property="og:description" content="{description}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="https://www.quidwise.co.uk/logo.svg">
    <meta name="twitter:card" content="summary">
    <link rel="stylesheet" href="../styles.css">
    <link rel="stylesheet" href="../pay-guide.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <script type="application/ld+json">{json.dumps(crumbs, ensure_ascii=False)}</script>
    {tag}
</head>
<body class="qw">
    {nav}
    <main>
        <div class="kicker">Take-home pay &nbsp; / &nbsp; Tax year {YEAR}</div>
        <h1>£{salary:,} a year after tax</h1>
        <p class="lead">In England, Wales and Northern Ireland, a £{salary:,} salary works out to about <strong>{gbp(monthly)} a month</strong> after income tax and National Insurance.</p>
        <div class="paytop">
            <section class="answer">
                <div class="kicker">Monthly take-home pay</div>
                <strong class="figure">{gbp(monthly)}</strong>
                <div class="strip" aria-hidden="true">
                    <span class="net" style="flex:{net}"></span><span class="it" style="flex:{tax}"></span><span class="ni" style="flex:{ni}"></span>
                </div>
                <div class="key"><span><i class="net"></i>Keep {net/gross*100:.1f}%</span><span><i class="it"></i>Tax {tax/gross*100:.1f}%</span><span><i class="ni"></i>NI {ni/gross*100:.1f}%</span></div>
                <div class="pair split">
                    <div><span>Per week</span><b>{gbp(weekly)}</b></div>
                    <div><span>Per year</span><b>{gbp(net)}</b></div>
                </div>
            </section>
            <section class="panel paytable">
                <h2>Where your pay goes</h2>
                <table aria-label="Gross pay, deductions and take-home pay">
                    <thead><tr><th scope="col">Pay</th><th scope="col">Year</th><th scope="col">Month</th><th scope="col">Week</th></tr></thead>
                    <tbody>{row('Gross pay',gross)}{row('Income tax',tax)}{row('Employee NI',ni)}</tbody>
                    <tfoot>{row('Take-home',net)}</tfoot>
                </table>
                <p class="note">Estimates assume one job, a standard Personal Allowance, employee NI below State Pension age and no pension or student loan deductions.</p>
            </section>
        </div>
        <div class="columns">
            <section class="panel">
                <h2>What would a £1,000 pay rise add?</h2>
                <p>On £{salary+1000:,} you’d keep an extra <strong>{gbp(raise_net / 12)} each month</strong>, or {gbp(raise_net)} a year.</p>
                <p class="note">{detail}</p>
                <a class="action" href="../income-tax-calculator.html#salary={salary}" data-qw="personalise">Adjust this salary</a>
                <p class="note">Add a pension, bonus or student loan, or switch to Scottish income tax rates.</p>
            </section>
            <section class="panel">
                <h2>Compare nearby salaries</h2>
                <div class="near">{links}</div>
                <a class="rowlink" href="../" data-qw="compare">Compare two salaries</a>
                <a class="rowlink" href="../mortgage-affordability.html" data-qw="affordability">Estimate mortgage borrowing</a>
                <a class="rowlink" href="../budget-planner.html" data-qw="budget">Plan a monthly budget</a>
            </section>
        </div>
        <p class="note">We use <a href="{SOURCE}">HMRC’s {YEAR} rates</a> and divide annual totals by 12 or 52. Payroll rounding, your tax code and the way NI is calculated each pay period can change the amount on your payslip.</p>
    </main>
    <footer>© 2026 QuidWise &nbsp; · &nbsp; Estimates for general information only. &nbsp; <a href="../income-tax-calculator.html">Income tax calculator</a></footer>
    <script src="../navigation.js"></script>
    <script>
        document.addEventListener('click', function (event) {{
            const link = event.target.closest('a[data-qw]');
            if (link && typeof gtag === 'function') gtag('event', 'salary_next_step', {{destination:link.dataset.qw}});
        }});
    </script>
</body>
</html>
"""


def main():
    home = (ROOT/'index.html').read_text(encoding='utf-8')
    tag = re.search(r'<!-- Google tag .*?</script>\s*<script>.*?</script>', home, re.S).group()
    nav = re.search(r'<nav class="main-nav">.*?</nav>', home, re.S).group()
    nav = re.sub(r'(href|src)="(?![#/])',r'\1="../',nav)
    directory = ROOT / 'income-tax-calculator'
    directory.mkdir(exist_ok=True)
    for salary in SALARIES:
        (directory/f'{salary}.html').write_text(generate_page_content(salary, nav, tag), encoding='utf-8')
    print(f'Built {len(SALARIES)} salary guides for {YEAR}.')


if __name__ == '__main__':
    main()
