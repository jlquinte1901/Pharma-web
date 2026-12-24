export type TravelMode = 'driving' | 'foot'

export type DirectionsStep = {
  instruction: string
  distanceMeters: number
  roadName: string | null
}

export type DirectionsRoute = {
  distanceMeters: number
  durationSeconds: number
  /** Route geometry as [lng, lat] pairs. */
  geometry: [number, number][]
  steps: DirectionsStep[]
  via: string[]
}

type OsrmStep = {
  distance?: number
  duration?: number
  name?: string
  maneuver?: {
    type?: string
    modifier?: string
    exit?: number
  }
}

type OsrmRoute = {
  distance?: number
  duration?: number
  geometry?: {
    coordinates?: unknown
  }
  legs?: Array<{
    steps?: OsrmStep[]
  }>
}

type OsrmResponse = {
  code?: string
  routes?: OsrmRoute[]
}

function modifierWord(modifier: string | undefined): string {
  switch (modifier) {
    case 'left':
    case 'right':
    case 'sharp left':
    case 'sharp right':
    case 'slight left':
    case 'slight right':
    case 'uturn':
    case 'straight':
      return modifier === 'uturn'
        ? 'U-turn'
        : modifier === 'slight left' || modifier === 'slight right'
          ? `slightly ${modifier.split(' ')[1]}`
          : modifier
    default:
      return ''
  }
}

function formatStepInstruction(step: OsrmStep, destinationName: string): string {
  const type = step.maneuver?.type ?? ''
  const modifier = modifierWord(step.maneuver?.modifier)
  const road = step.name?.trim()
  const onto = road ? ` onto ${road}` : ''

  switch (type) {
    case 'depart':
      return road ? `Head out on ${road}` : 'Start your trip'
    case 'arrive':
      return `Arrive at ${destinationName}`
    case 'turn':
      return modifier ? `Turn ${modifier}${onto}` : `Continue${onto || ' straight'}`
    case 'new name':
    case 'continue':
      return modifier && modifier !== 'straight'
        ? `Continue ${modifier}${onto}`
        : `Continue${onto || ' straight'}`
    case 'merge':
      return `Merge ${modifier || 'ahead'}${onto}`
    case 'fork':
      return `Keep ${modifier || 'straight'} at the fork${onto}`
    case 'end of road':
      return modifier ? `Turn ${modifier}${onto}` : `Continue${onto}`
    case 'roundabout':
    case 'rotary': {
      const exit = step.maneuver?.exit
      return `At the roundabout${exit ? `, take exit ${exit}` : ''}${onto}`
    }
    case 'on ramp':
      return `Take the ramp${onto}`
    case 'off ramp':
      return `Take the exit${onto}`
    default:
      return road ? `Continue on ${road}` : 'Continue'
  }
}

/**
 * Parses an OSRM route response into the shape used by the in-app directions
 * panel. Throws when OSRM did not return a usable route.
 */
export function parseOsrmRoute(payload: unknown, destinationName: string): DirectionsRoute {
  const data = payload as OsrmResponse

  if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('No route could be found to this pharmacy.')
  }

  const route = data.routes[0]
  const rawCoordinates = route.geometry?.coordinates
  const geometry: [number, number][] = Array.isArray(rawCoordinates)
    ? rawCoordinates
        .filter(
          (pair): pair is [unknown, unknown] =>
            Array.isArray(pair) &&
            Number.isFinite(Number(pair[0])) &&
            Number.isFinite(Number(pair[1])),
        )
        .map(([lng, lat]) => [Number(lng), Number(lat)])
    : []

  if (geometry.length < 2) {
    throw new Error('No route could be found to this pharmacy.')
  }

  const rawSteps = route.legs?.[0]?.steps ?? []
  const steps: DirectionsStep[] = rawSteps.map((step) => ({
    instruction: formatStepInstruction(step, destinationName),
    distanceMeters: Number.isFinite(step.distance) ? Number(step.distance) : 0,
    roadName: step.name?.trim() || null,
  }))

  const via: string[] = []

  for (const step of rawSteps) {
    const name = step.name?.trim()

    if (name && !via.includes(name)) {
      via.push(name)
    }
  }

  return {
    distanceMeters: Number.isFinite(route.distance) ? Number(route.distance) : 0,
    durationSeconds: Number.isFinite(route.duration) ? Number(route.duration) : 0,
    geometry,
    steps,
    via: via.slice(0, 3),
  }
}

export function formatRouteDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) {
    return 'Distance unavailable'
  }

  if (meters < 1000) {
    return `${Math.max(10, Math.round(meters / 10) * 10)} m`
  }

  return `${(meters / 1000).toFixed(1)} km`
}

export function formatRouteDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return 'Time unavailable'
  }

  if (seconds < 60) {
    return '1 min'
  }

  const minutes = Math.round(seconds / 60)

  if (minutes < 60) {
    return `${minutes} min`
  }

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  return remainder > 0 ? `${hours} h ${remainder} min` : `${hours} h`
}
