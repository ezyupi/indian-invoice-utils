# frozen_string_literal: true

# Run with: ruby test_ruby.rb
require 'minitest/autorun'
require_relative 'lib/indian_invoice_utils'

class TestIndianInvoiceUtils < Minitest::Test
  U = IndianInvoiceUtils

  def test_gst_always_adds_up
    [0, '0.25', 3, 5, 18, 40].each do |rate|
      (0..5000).each do |paise|
        [true, false].each do |igst|
          [U.add_gst(paise, rate, inter_state: igst), U.remove_gst(paise, rate, inter_state: igst)].each do |t|
            assert_equal t[:total], t[:taxable] + t[:cgst] + t[:sgst] + t[:igst]
          end
          assert_equal paise, U.remove_gst(paise, rate, inter_state: igst)[:total]
        end
      end
    end
  end

  def test_gst_examples
    assert_equal({ taxable: 100_000, cgst: 9000, sgst: 9000, igst: 0, total: 118_000 }, U.add_gst(100_000, 18))
    assert_equal({ taxable: 84_661, cgst: 7620, sgst: 7619, igst: 0, total: 99_900 }, U.remove_gst(99_900, 18))
    assert_raises(ArgumentError) { U.add_gst(10.5, 18) }
  end

  def test_checks
    assert U.gstin?('27AAPFU0939F1ZV')
    refute U.gstin?('27AAPFU0939F1ZW')
    assert U.ifsc?('SBIN0001234')
    refute U.ifsc?('SBIN1001234')
  end

  def test_numbers
    assert_equal '2026-27', U.financial_year(Date.new(2027, 3, 31))
    assert_equal 'INV/2026-27/0042', U.next_invoice_number('INV/2026-27/0041', date: Date.new(2026, 12, 1))
    assert_equal 'INV/2027-28/0001', U.next_invoice_number('INV/2026-27/0315', date: Date.new(2027, 4, 1))
    assert_raises(ArgumentError) { U.next_invoice_number(prefix: 'MUMBAI', date: Date.new(2026, 12, 1)) }
  end

  def test_text
    assert_equal '₹12,34,567.50', U.format_rupees(123_456_750)
    assert_equal 'Rupees One Crore Only', U.in_words(1_000_000_000)
    assert_equal 'Seventy Five Paise Only', U.in_words(75)
  end
end
