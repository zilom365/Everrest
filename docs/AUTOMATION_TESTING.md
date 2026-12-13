## 8. Automated Test Execution Results

The automated testing suite was executed using Playwright
with the Chromium browser on 13 December 2026.

All 20 automated UI test cases passed successfully.

### Test Execution Summary

| Testing Metric | Result |
|----------------|--------|
| Automation Framework | Playwright |
| Playwright Version | 1.66.0 |
| Browser | Chromium |
| Operating System | Windows |
| Total Test Cases | 20 |
| Passed | 20 |
| Failed | 0 |
| Flaky | 0 |
| Skipped | 0 |
| Execution Time | 38.8 seconds |
| Success Rate | 100% |

### Detailed Test Results

| Test ID | Test Scenario | Status |
|---------|---------------|--------|
| AT-01 | Homepage loading | ✅ Passed |
| AT-02 | EverRest logo verification | ✅ Passed |
| AT-03 | Main navigation visibility | ✅ Passed |
| AT-04 | Search button visibility | ✅ Passed |
| AT-05 | Find a loved one navigation | ✅ Passed |
| AT-06 | Empty search validation | ✅ Passed |
| AT-07 | Matching memorial search | ✅ Passed |
| AT-08 | No matching search results | ✅ Passed |
| AT-09 | Cemetery map navigation | ✅ Passed |
| AT-10 | Cemetery search field | ✅ Passed |
| AT-11 | Login page loading | ✅ Passed |
| AT-12 | Empty login validation | ✅ Passed |
| AT-13 | Invalid email validation | ✅ Passed |
| AT-14 | Incorrect login error handling | ✅ Passed |
| AT-15 | Registration page loading | ✅ Passed |
| AT-16 | Short password validation | ✅ Passed |
| AT-17 | Forgot password navigation | ✅ Passed |
| AT-18 | Guest profile access restriction | ✅ Passed |
| AT-19 | Guest admin access restriction | ✅ Passed |
| AT-20 | Mobile navigation interaction | ✅ Passed |

### Pass Rate Calculation

Pass Rate = (Passed Test Cases / Total Test Cases) × 100

Pass Rate = (20 / 20) × 100

**Final Pass Rate = 100%**

### Result Analysis

The automated test execution demonstrated that all 20
defined UI test scenarios satisfied their expected results.

The tested functionality included homepage accessibility,
navigation, search interactions, form validation, simulated
authentication error handling, guest access restrictions
and mobile navigation.

No failed, skipped or flaky tests were recorded during
the final execution.

The automated suite used simulated Supabase API responses
to ensure repeatable testing without modifying production
data.

Additional live integration testing is required to verify
production database operations, successful authentication,
GPS functionality, QR scanning and Premium media playback.

### Test Execution Evidence

![Playwright Automation Test Results](./images/playwright-results.png)