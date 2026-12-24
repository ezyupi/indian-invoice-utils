# frozen_string_literal: true

require 'date'

# Helpers for Indian invoices: GST splits, GSTIN and IFSC checks, invoice
# numbers that restart each April, rupee formatting and amounts in words.
#
# Money goes in and comes out as whole paise (Integer), so the parts of a bill
# always add back to the total. There are no dependencies and no network calls.
#
# @example A price that already includes 18% GST
#   IndianInvoiceUtils.remove_gst(99_900, 18)
#   # => { taxable: 84661, cgst: 7620, sgst: 7619, igst: 0, total: 99900 }
#
# @see https://ezyupi.com/gst-calculator The same sum in a browser
module IndianInvoiceUtils
  DIGITS = [*'0'..'9', *'A'..'Z'].freeze
  ONES = %w[Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen
            Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen].freeze
  TENS = %w[- - Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety].freeze
  UNITS = [[10_000_000, 'Crore'], [100_000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']].freeze
  private_constant :DIGITS, :ONES, :TENS, :UNITS

  module_function

  # Adds GST to a price that has no tax in it.
  #
  # @param paise [Integer] price in paise
  # @param rate [Numeric, String] GST rate in percent, such as 18 or "0.25"
  # @param inter_state [Boolean] true for a sale to another state (IGST)
  # @return [Hash{Symbol=>Integer}] taxable, cgst, sgst, igst and total, in paise
  def add_gst(paise, rate, inter_state: false)
    check(paise)
    split(paise, half_up(paise * rate.to_r / 100), inter_state)
  end

  # Finds the taxable value and tax inside a price that already includes GST.
  #
  # @param (see #add_gst)
  # @return (see #add_gst)
  def remove_gst(paise, rate, inter_state: false)
    check(paise)
    taxable = half_up(paise * 100 / (100 + rate.to_r))
    split(taxable, paise - taxable, inter_state)
  end

  # Checks the format and check digit of a GSTIN. It cannot tell you that the
  # number is registered or active.
  #
  # @param value [String]
  # @return [Boolean]
  def gstin?(value)
    id = value.to_s.strip.upcase
    return false unless id.match?(/\A\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\z/)

    sum = id[0, 14].each_char.with_index.sum do |char, i|
      (DIGITS.index(char) * (i.odd? ? 2 : 1)).divmod(36).sum
    end
    DIGITS[-sum % 36] == id[14]
  end

  # Checks the shape of an IFSC code: four letters, a zero, six letters or digits.
  #
  # @param value [String]
  # @return [Boolean]
  def ifsc?(value)
    value.to_s.strip.upcase.match?(/\A[A-Z]{4}0[A-Z0-9]{6}\z/)
  end

  # The April to March year a date falls in.
  #
  # @example
  #   IndianInvoiceUtils.financial_year(Date.new(2027, 3, 31)) # => "2026-27"
  # @param date [Date]
  # @return [String]
  def financial_year(date = Date.today)
    start = date.month >= 4 ? date.year : date.year - 1
    format('%d-%02d', start, (start + 1) % 100)
  end

  # The next number in a series such as INV/2026-27/0042, restarting each April.
  #
  # @param last [String, nil] the last number used
  # @raise [ArgumentError] if the number is longer than the 16 characters GST allows
  # @return [String]
  def next_invoice_number(last = nil, prefix: 'INV', digits: 4, date: Date.today)
    head = "#{prefix}/#{financial_year(date)}/"
    count = last.to_s.start_with?(head) ? last[head.length..].to_i + 1 : 1
    number = head + count.to_s.rjust(digits, '0')
    raise ArgumentError, "#{number} is longer than 16 characters" if number.length > 16

    number
  end

  # Writes an amount with Indian commas.
  #
  # @example
  #   IndianInvoiceUtils.format_rupees(123_456_750) # => "₹12,34,567.50"
  # @param paise [Integer]
  # @return [String]
  def format_rupees(paise)
    rupees, rest = paise.abs.divmod(100)
    grouped = rupees.to_s.gsub(/(?<=\d)(?=(\d\d)*\d{3}\z)/, ',')
    format('%s₹%s.%02d', paise.negative? ? '-' : '', grouped, rest)
  end

  # Writes an amount in words with lakh and crore, for invoices and cheques.
  # Compare a figure with https://ezyupi.com/amount-in-words
  #
  # @example
  #   IndianInvoiceUtils.in_words(12_545_050)
  #   # => "Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only"
  # @param paise [Integer]
  # @return [String]
  def in_words(paise)
    check(paise)
    rupees, rest = paise.divmod(100)
    return "#{words(rest)} Paise Only" if rupees.zero? && rest.positive?

    "Rupees #{words(rupees)}#{" and #{words(rest)} Paise" if rest.positive?} Only"
  end

  class << self
    private

    def check(paise)
      raise ArgumentError, 'Give a whole number of paise, zero or more' unless paise.is_a?(Integer) && paise >= 0
    end

    def half_up(rational)
      (rational + Rational(1, 2)).floor
    end

    def split(taxable, tax, inter_state)
      cgst = inter_state ? 0 : (tax + 1) / 2
      { taxable: taxable, cgst: cgst, sgst: inter_state ? 0 : tax - cgst,
        igst: inter_state ? tax : 0, total: taxable + tax }
    end

    def words(number)
      return ONES[number] if number < 20
      return [TENS[number / 10], (ONES[number % 10] if number % 10 != 0)].compact.join(' ') if number < 100

      out = UNITS.filter_map do |size, name|
        count, number = number.divmod(size)
        "#{words(count)} #{name}" if count.positive?
      end
      out << words(number) if number.positive?
      out.join(' ')
    end
  end
end
