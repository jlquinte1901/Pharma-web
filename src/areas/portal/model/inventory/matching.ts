import type { InventoryItem, MedicineMatchCandidate } from '@/areas/portal/model/inventory/types'

const KNOWN_FORMS = [
  'tablet',
  'capsule',
  'syrup',
  'suspension',
  'solution',
  'injection',
  'suppository',
  'ointment',
  'cream',
  'drops',
  'sachet',
  'ampule',
  'vial',
  'nebule',
  'inhaler',
  'spray',
  'lotion',
  'gel',
  'patch',
  'lozenge',
  'powder',
  'granules',
  'mouthwash',
  'shampoo',
  'elixir',
  'emulsion',
  'foam',
  'aerosol',
]

function normalizeStrength(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

function normalizeForm(value: string): string {
  const lower = value.trim().toLowerCase()

  if (lower === 'tab' || lower === 'tabs') {
    return 'tablet'
  }

  if (lower === 'cap' || lower === 'caps') {
    return 'capsule'
  }

  if (lower === 'syr') {
    return 'syrup'
  }

  if (lower === 'susp') {
    return 'suspension'
  }

  if (lower === 'inj') {
    return 'injection'
  }

  return lower
}

export function parseLocalIdentity(localName: string): {
  strength: string | null
  form: string | null
} {
  const strengthMatch = localName.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|l|%|iu)\b/i)
  const words = localName
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
  const form = words.find((word) => KNOWN_FORMS.includes(normalizeForm(word))) ?? null

  return {
    strength: strengthMatch ? `${strengthMatch[1]}${strengthMatch[2]}` : null,
    form: form ? normalizeForm(form) : null,
  }
}

export function matchWarnings(
  localName: string,
  candidate: Pick<MedicineMatchCandidate, 'strength' | 'dosage_form'>,
): string[] {
  const warnings: string[] = []
  const local = parseLocalIdentity(localName)

  if (
    local.strength &&
    candidate.strength &&
    normalizeStrength(local.strength) !== normalizeStrength(candidate.strength)
  ) {
    warnings.push(
      `Strength differs: item says ${local.strength}, catalog says ${candidate.strength}.`,
    )
  }

  if (
    local.form &&
    candidate.dosage_form &&
    normalizeForm(local.form) !== normalizeForm(candidate.dosage_form)
  ) {
    warnings.push(
      `Dosage form differs: item says ${local.form}, catalog says ${candidate.dosage_form}.`,
    )
  }

  return warnings
}

export function isPublishable(item: InventoryItem): boolean {
  return item.match_status === 'confirmed' && item.medicine !== null
}
