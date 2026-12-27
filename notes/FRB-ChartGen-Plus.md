# FRB Default-Plus charts

Agreed 2026-12-27; future development only.

Current FRB uses default charts. Preserve the existing default chart and ChartGen engine. Add an optional Default-Plus FRB chart object backed by ChartGen-Plus and CORE History-Plus when the capability is needed.

ChartGen-Plus will request selected properties across MIDs in one server-side extraction. Each trace uses its original X/Y arrays and semantic identity; charts can overlay different sample intervals without interpolation. Calibration and other numerical algorithms may consume the same data format, applying their own time alignment as required.

Do not change existing live RTDB history synchronisation, default charts or renderer to prepare for this future feature.
