# Project Brief: AeroPulse Micro-Actuator Rig (Prototype Progress Update)

## Overview
AeroPulse is a closed-loop piezo-optical micro-actuator module designed for sub-micron alignment in benchtop biomedical & photonics instrumentation.

## Verified Prototype Status (Current Milestone)
- **Optical Sensor Shroud (`optical_shroud`)**: CNC 6061-T6 aluminum housing with coaxial alignment viewport.
- **Deterministic Compute Core (`main_component`)**: STM32H7 / ARM Cortex-M7 + FPGA DSP executing closed-loop sensor fusion in `1.8ms` (`99.4%` positional repeatability on benchtop rig).
- **Piezo Flexure Stage (`actuator_stage`)**: Zero-backlash flexure mechanism tested at `420Hz` step response.
- **Thermal Isolation Base (`base_manifold`)**: Passive heat dissipation kinematic mount.

## Unverified / Pending Capabilities (DO NOT CLAIM AS COMPLETED)
- Fully autonomous unattended multi-sample operation (`status: "unverified"`, `allowed_in_video: false`).
- Sterile autoclave enclosure rating (scheduled for Milestone 3 DFM revision).
