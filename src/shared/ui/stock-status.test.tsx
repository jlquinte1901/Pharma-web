import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StockStatus } from '@/shared/ui/stock-status'

describe('StockStatus', () => {
  it('renders not listed and out of stock as distinct states', () => {
    const { rerender } = render(<StockStatus availability="not_listed" freshness={null} />)

    expect(screen.getByText('Not listed')).toBeInTheDocument()
    expect(screen.queryByText('Out of stock')).not.toBeInTheDocument()

    rerender(
      <StockStatus
        availability="out_of_stock"
        freshness="fresh"
        lastConfirmedAt="2026-12-20T08:00:00Z"
      />,
    )

    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    expect(screen.queryByText('Not listed')).not.toBeInTheDocument()
    expect(screen.getByText(/Updated/i)).toBeInTheDocument()
  })

  it('shows unknown availability when freshness is unknown for an available listing', () => {
    render(
      <StockStatus
        availability="in_stock"
        freshness="unknown"
        lastConfirmedAt="2026-12-01T08:00:00Z"
      />,
    )

    expect(screen.getByText('Availability unknown')).toBeInTheDocument()
    expect(screen.queryByText('In stock')).not.toBeInTheDocument()
  })
})
