export type LocationSource = 'geocoded' | 'pin_adjusted' | 'gps'

export type BranchHour = {
  day_of_week: number
  opens_at: string | null
  closes_at: string | null
  is_closed: boolean
}

export type Branch = {
  id: string
  organization_id: string
  name: string
  status: 'pending' | 'active' | 'suspended'
  address: {
    line_1: string
    line_2: string | null
    barangay: string | null
    city_municipality: string
    province: string
    postal_code: string | null
    country: string
  }
  phone: string | null
  location: { lat: number | null; lng: number | null } | null
  location_source: LocationSource | null
  location_confirmed_at: string | null
  verification_status: 'declared' | 'verified'
  hours: BranchHour[]
  created_at: string | null
  updated_at: string | null
}

export type BranchPayload = {
  name: string
  address_line_1: string
  address_line_2: string | null
  barangay: string | null
  city_municipality: string
  province: string
  postal_code: string | null
  country: 'PH'
  phone: string | null
  latitude: number
  longitude: number
  location_source: LocationSource
  hours: BranchHour[]
}

export type OrganizationDetail = {
  id: string
  name: string
  status: 'pending' | 'active' | 'suspended'
  declared_business_name: string | null
  declared_address: string | null
  declared_phone: string | null
  declared_email: string | null
  created_at: string | null
  updated_at: string | null
}

export type OrganizationUpdatePayload = {
  name?: string
  declared_business_name?: string | null
  declared_address?: string | null
  declared_phone?: string | null
  declared_email?: string | null
}
