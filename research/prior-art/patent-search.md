# Preliminary Patent Search Notes

**Date:** 2026-11-29  
**Method:** Keyword web search of Google Patents-indexed public pages. This is not a legal patentability or freedom-to-operate search.

## Lead 1 — US12314449B1

**Title:** Systems and methods for managing privacy policy violations  
**Public source:** https://patents.google.com/patent/US12314449B1/en  
**Surfaced claim concept:** obtaining a privacy policy intermediate representation generated from a website privacy policy in natural language, comparing website behavior against the representation, and enforcing it with a security action. One claim excerpt describes denying requests to add networks not listed in the policy.

**Potential overlap:** formal privacy policy IR, behavior comparison, security action.  
**Potential distinction:** Sentinel's first release takes a directly authored local user policy and compiles it to the browser's DNR engine. The surfaced patent lead concerns extraction of website privacy policy text and comparison with observed website behavior.  
**Unknowns:** full claim scope, dependent claims, prosecution history, related family, continuations, international family, assignments, current legal status and whether Sentinel's intended future features enter the claim scope.  
**Required action:** patent attorney claim chart before commercialization or patent filing.

## Lead 2 — US20180343174A1

**Title/subject:** Rule based page processing and network request processing in browsers  
**Public source:** https://patents.google.com/patent/US20180343174A1/en  
**Surfaced disclosure:** browser extensions specify declarative condition/action rules; browser stores and evaluates rules and applies actions to network requests or DOM-related state.

**Potential overlap:** generic browser extension rule processing and declarative network enforcement.  
**Potential distinction:** this is general browser rule infrastructure rather than a specific user privacy policy language or Sentinel's evidence model.  
**Unknowns:** claim validity, family/status, relevant prosecution history, jurisdictions and claim chart.  
**Required action:** counsel review if relying on a proprietary technical claim around policy compilation or DNR execution.

## Conclusion

These leads make it unsafe to claim novelty based merely on a privacy policy IR compiled into browser actions. This search did not assess patentability, infringement or freedom to operate. A broader search should cover user privacy preference languages, browser policy agents, client-side privacy enforcement, consent enforcement, privacy-policy compliance monitoring, cryptographic audit trails and capability-aware cross-platform compilation.
