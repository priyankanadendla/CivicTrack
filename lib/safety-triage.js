'use strict';

const RISK_LEVELS = Object.freeze(['Low', 'Moderate', 'High', 'Critical']);
const DEFAULT_SIGNALS = Object.freeze({
  exposedElectricalWires: { weight: 5, label: 'Exposed electrical wiring' },
  openManhole: { weight: 4, label: 'Open manhole or uncovered drain' },
  activeFlooding: { weight: 4, label: 'Active flooding' },
  structuralCollapse: { weight: 5, label: 'Structural collapse risk' },
  blockedEmergencyAccess: { weight: 4, label: 'Emergency access obstruction' },
  contaminatedWater: { weight: 4, label: 'Possible water contamination' },
  fireOrSmoke: { weight: 5, label: 'Fire or smoke reported' },
  injuryReported: { weight: 5, label: 'Person injured' },
  vulnerablePeoplePresent: { weight: 2, label: 'Vulnerable people may be affected' },
  nightTimeExposure: { weight: 1, label: 'Issue occurs in low visibility conditions' },
});

function riskBand(score, thresholds = { moderate: 2, high: 5, critical: 8 }) {
  if (!Number.isFinite(score) || score < 0) throw new RangeError('Risk score must be non-negative.');
  if (score >= thresholds.critical) return 'Critical';
  if (score >= thresholds.high) return 'High';
  if (score >= thresholds.moderate) return 'Moderate';
  return 'Low';
}

function assessSafety(input, options = {}) {
  if (!input || typeof input !== 'object') throw new TypeError('Safety assessment input is required.');
  const signals = options.signals || DEFAULT_SIGNALS;
  const findings = [];
  let score = 0;
  for (const [key, definition] of Object.entries(signals)) {
    if (input[key] === true) {
      score += definition.weight;
      findings.push({ key, label: definition.label, weight: definition.weight });
    }
  }
  const band = riskBand(score, options.thresholds);
  const emergency = band === 'Critical' || input.injuryReported === true || input.fireOrSmoke === true;
  return {
    score,
    band,
    emergency,
    findings,
    recommendedResponse: emergency ? 'Contact emergency services and notify the responsible authority immediately.'
      : band === 'High' ? 'Prioritize field inspection and assign a qualified response team.'
        : band === 'Moderate' ? 'Schedule prompt inspection and monitor for escalation.'
          : 'Process through the standard municipal service queue.',
    requiresSupervisorReview: band === 'High' || band === 'Critical',
  };
}

function triageComplaints(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  return complaints.map(complaint => {
    const assessment = assessSafety(complaint.safetySignals || complaint, options);
    return {
      reference: complaint.reference || complaint.id || null,
      ...assessment,
    };
  }).sort((a, b) => RISK_LEVELS.indexOf(b.band) - RISK_LEVELS.indexOf(a.band) || b.score - a.score);
}

function shouldInterruptQueue(assessment) {
  return Boolean(assessment && (assessment.emergency || assessment.band === 'Critical'));
}

function buildSafetyNotice(complaint, assessment, options = {}) {
  if (!complaint || !assessment) throw new TypeError('Complaint and safety assessment are required.');
  return {
    complaintReference: complaint.reference || complaint.id || null,
    severity: assessment.band,
    emergency: assessment.emergency,
    title: assessment.emergency ? 'Immediate safety response required' : 'Safety review required',
    message: assessment.recommendedResponse,
    findings: assessment.findings.map(item => item.label),
    createdAt: (options.now ? new Date(options.now) : new Date()).toISOString(),
  };
}

module.exports = { RISK_LEVELS, DEFAULT_SIGNALS, riskBand, assessSafety, triageComplaints, shouldInterruptQueue, buildSafetyNotice };
