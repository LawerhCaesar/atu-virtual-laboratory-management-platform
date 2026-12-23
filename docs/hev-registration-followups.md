# Registration catalogue and HEV web verification

## Registration

The previous client hid the lecturer programme and required a student award before it showed any options. The registration form now intersects the reviewed source list with active database records. Students can choose a programme first. Lecturers provide the staff ID needed for their profile. Original requests remain in registration_academics. Administrator approval validates and saves the profile and activation in one transaction. Later verified changes require an audit reason.

Local SQLite import totals for the 2026/27 catalogue

| School or faculty | Departments with choices | Programmes | Awards |
|---|---:|---:|---|
| Faculty of Engineering | 3 | 14 | BTECH 6, HND 4, MTECH 2, TECHNICIAN 2 |
| Faculty of Built Environment | 2 | 10 | BTECH 4, HND 3, MSC 1, MTECH 2 |
| Faculty of Applied Sciences | 4 | 14 | BTECH 9, HND 4, MTECH 1 |
| Faculty of Applied Arts | 3 | 10 | BTECH 4, DIPLOMA 1, HND 2, MTECH 3 |
| ATU Business School | 4 | 16 | BTECH 8, DIPLOMA 2, HND 5, MTECH 1 |
| ATU Graduate School | 0 | 15 | MSC 6, MTECH 9 |

Graduate School entries without a verified teaching department have a direct school association. This does not grant course access. HND, BTech and MTech retain the D, B and M endings. For MSc, technician and diploma records the platform checks nine alphanumeric characters without assuming a suffix. Confirm the latter formats with the registrar.

### Published titles awaiting academic assignment

These offerings stay out of the dropdown until ATU confirms a faculty or department. The list includes certificates. See the individual source references in the [catalogue](../apps/academics/data/atu_catalogue_2026_2027.json).

- [BTech Multimedia Communication](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Applied Informatics](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Data Science and Analytics](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Chemical and Process Engineering](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Renewable Energy Technology](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Architectural Technology](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [BTech Artificial Intelligence & Computational Mathematics](https://atu.edu.gh/wp-content/uploads/2026/12/ATU-SPECIAL-ADMISSION.pdf)
- [BSc Economics and Finance](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [Diploma in Business Administration](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Banking Technology & Accounting](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Information Technology (IT)](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Interior Design and Technology](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Procurement and Supply Chain Management](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Architectural Technology](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Hotel and Catering Management](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Cyber Security](https://atu.edu.gh/diploma-professional-programmes/)
- [Diploma in Data Science & Analytics](https://atu.edu.gh/wp-content/uploads/2026/12/ATU-SPECIAL-ADMISSION.pdf)
- [Construction Technician Course (CTC) Part I & II](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [Electrical Engineering Technician (EET) Part I & II](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [Refrigeration Technician Part I & II](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [Science Laboratory Technician Part I](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [Advanced Fashion](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [International Certificate in Logistics and Transport (CILT)](https://atu.edu.gh/diploma-professional-programmes/)
- [International Diploma in Logistics and Transport (DILT)](https://atu.edu.gh/diploma-professional-programmes/)
- [International Advanced Diploma in Logistics and Transport (ADILT)](https://atu.edu.gh/diploma-professional-programmes/)

### Official sources

- [directory](https://atu.edu.gh/academic-departments/)
- [admissions_2026](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf)
- [btech](https://atu.edu.gh/bachelor-of-technology-programmes-4-year-straight-2-year-top-up-degree/)
- [hnd](https://atu.edu.gh/higher-national-diploma-3-years/)
- [sciences](https://atu.edu.gh/faculty-of-applied-sciences/)
- [mechanical](https://atu.edu.gh/department-of-mechanical-engineering/)
- [electrical](https://atu.edu.gh/department-of-electrical-electronic-engineering/)
- [civil](https://atu.edu.gh/department-of-civil-engineering/)
- [building](https://atu.edu.gh/department-of-building-technology/)
- [interior](https://atu.edu.gh/faculty-of-built-environment/)
- [mathematics](https://atu.edu.gh/department-of-applied-mathematics-statistics/)
- [slt](https://atu.edu.gh/department-of-science-laboratory-technology/)
- [computing](https://atu.edu.gh/department-of-computer-science/)
- [medical](https://atu.edu.gh/department-of-medical-laboratory-technology/)
- [liberal](https://atu.edu.gh/department-of-liberal-studies-and-communications-technology/)
- [fashion](https://atu.edu.gh/faculty-of-applied-arts/)
- [hospitality](https://atu.edu.gh/faculty-of-applied-arts/)
- [accounting](https://atu.edu.gh/faculty-of-business/)
- [management](https://atu.edu.gh/department-of-management-and-public/)
- [procurement](https://atu.edu.gh/department-of-procurement-and-supply-chain-management/)
- [marketing](https://atu.edu.gh/marketing/)
- [engineering_report](https://atu.edu.gh/wp-content/uploads/2024/12/vice-chancellors-report.pdf)
- [fees_2025](https://atu.edu.gh/wp-content/uploads/2025/08/Schedule-Of-Fees-For-2025-2026_250813_123212.pdf)
- [graduate_current](https://atu.edu.gh/gradsch/academic-programmes/)
- [special_december](https://atu.edu.gh/wp-content/uploads/2026/12/ATU-SPECIAL-ADMISSION.pdf)
- [diploma_current](https://atu.edu.gh/diploma-professional-programmes/)

## 12 V event control

The original web calculator applied one decision to all stops. The default event calculation checks each forecast, includes accessories and one crank, then checks the changing actual wait at up to one-second intervals. Each input row is a distinct driver encounter. The moving fuel allowance is booked once. Idle fuel depends on measured stationary time. Restart energy and accessory energy reduce charge, and their fuel equivalent is included once. There is no inter-stop SOC recovery model. Speed, brake and accelerator are input values. RPM remains illustrative.

With six 30 s waits at 500 W, starting at 60% previously produced six restarts and 56.42857% final SOC. Event control now inhibits all six and preserves 60%. At 85%, six restarts give 81.42857% and 518.373524 g versus 532.4 g conventional fuel. The mixed 3, 7, 15 and 30 s schedule rejects the first wait and allows 52 s off. Tests cover one-shot driver restart, overload, brake release, accelerator, motion, fault and loss of readiness. The educational bounds and timing assumptions still need comparison with the dissertation. No MATLAB, Appendix A or native solver claim is made.

## Series–parallel energy accounting

The original solver counted an extra interval at zero and clamped SOC after crediting all generated energy. Now elapsed time determines room in kW before allocation. Positive battery power is discharge. Battery terminal power is measured at the DC connection. Stored power includes the appropriate single charge or discharge efficiency. Wheel braking passes through final drive, MG2 and inverter, then auxiliaries. Surplus engine charging is curtailed. Unmet braking is exposed because this model has no separate friction brake. Unmet braking and storage-side curtailed charge are different measures and must not be added together.

The legacy recoveredEnergyKWh equals brakingRecoveryKWh plus engineChargingKWh. Subtract withdrawnEnergyKWh to reconcile net SOC movement. rejectedEnergyKWh is the curtailed stored-equivalent amount after machine limits. It never increases SOC.

| Test | Stored charge before → after (kWh) | Final SOC before → after (%) | Fuel before → after (L) | Transitions |
|---|---|---|---|---|
| Manual 80% | 0.01488696 → 0 | 80 → 80 | 0 → 0 | 0 |
| Manual 79.99% | 0.01488696 → 0.00020000 | 80 → 80 | 0 → 0 | 0 |
| All modes | 0.08268796 → 0.08052199 | 60.278600 → 60.164443 | 0.077060 → 0.077064 | 9 |
| Urban | 0.03922741 → 0.03240368 | 58.624981 → 58.268451 | 0.003086 → 0.003088 | 8 |
| Highway | 0.05783343 → 0.05742467 | 59.160131 → 59.144042 | 0.071420 → 0.071443 | 5 |

The first all-mode transition now occurs at 0.5 s instead of 0.4 s because time zero no longer advances dwell. Changes to conversion direction, accessory demand and curtailment affect delivered wheel power, subsequent speed control, SOC and fuel. Future Simulink and thesis checks should review the integration convention, energy boundaries, reserve rules and demonstration values before adopting these results.

## Verification and release

Local environment uses Django, SQLite, Node and headless Chrome. The original and corrected exports are in review-evidence/hev-followups/before and after. The latter includes 4-0.8.png, 4-0.7999.png, event.png, STUDENT.png, LECTURER.png and pending.png. Evidence stays outside version control.

- Run `node --test tests/series-parallel/*.mjs tests/micro_hybrid/*.mjs` for 29 solver tests.
- Run `.venv/bin/python -m pytest -q` for the Django suite. SQLite passed 358 tests and skipped the PostgreSQL row-lock test.
- Use `ATU_BROWSER_CHANNEL=chrome .venv/bin/python -m pytest -m e2e tests/e2e/test_registration_index.py tests/e2e/test_micro_hybrid_ui.py tests/e2e/test_series_parallel*.py` for local browser checks. The boundary exports use the configuration in tests/series-parallel/braking.json.
- The isolated import created six schools or faculties, 17 departments and 79 active programmes. Sixteen departments have confirmed programmes. The second import created zero rows. Twenty-six published offerings still lack confirmed assignments.
- No production deployment or database changes. On an authorised release the existing Render startup runs migrations and `python manage.py import_atu_catalogue --apply`. Verify active counts, both public roles and protected administrator review on the deployed service before signing off.
