import { describe, it, expect } from 'vitest';
import { cartTransformRun } from './cart_transform_run';

/**
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 */

describe('cart transform function', () => {
  it('returns no operations when no rules configured', () => {
    const result = cartTransformRun({
      cart: {
        lines: [],
        buyerIdentity: null,
      },
      shop: {},
    });
    const expected = /** @type {CartTransformRunResult} */ ({ operations: [] });

    expect(result).toEqual(expected);
  });

  it('returns no operations when cart total is below threshold', () => {
    const result = cartTransformRun({
      cart: {
        lines: [
          {
            id: 'line1',
            quantity: 1,
            cost: {
              amountPerQuantity: { amount: '10.00', currencyCode: 'USD' },
              totalAmount: { amount: '10.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              title: 'Product 1',
              product: { id: 'gid://shopify/Product/1', title: 'Product' },
            },
          },
        ],
        buyerIdentity: null,
      },
      shop: {
        freeGiftRules: {
          type: 'json',
          jsonValue: [
            {
              threshold: 50,
              giftVariantId: 'gid://shopify/ProductVariant/999',
              quantity: 1,
              title: 'Free Gift',
            },
          ],
        },
      },
    });

    expect(result).toEqual({ operations: [] });
  });

  it('adds free gift when cart total meets threshold', () => {
    const result = cartTransformRun({
      cart: {
        lines: [
          {
            id: 'line1',
            quantity: 2,
            cost: {
              amountPerQuantity: { amount: '30.00', currencyCode: 'USD' },
              totalAmount: { amount: '60.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              title: 'Product 1',
              product: { id: 'gid://shopify/Product/1', title: 'Product' },
            },
          },
        ],
        buyerIdentity: null,
      },
      shop: {
        freeGiftRules: {
          type: 'json',
          jsonValue: [
            {
              threshold: 50,
              giftVariantId: 'gid://shopify/ProductVariant/999',
              quantity: 1,
              title: 'Free Gift',
            },
          ],
        },
      },
    });

    expect(result.operations).toHaveLength(1);
    expect(result.operations[0].expand.expandedCartItems[0]).toMatchObject({
      merchandiseId: 'gid://shopify/ProductVariant/999',
      quantity: 1,
      price: {
        adjustment: {
          fixedPricePerUnit: {
            amount: '0.00',
          },
        },
      },
    });
  });

  it('does not add gift if already in cart', () => {
    const result = cartTransformRun({
      cart: {
        lines: [
          {
            id: 'line1',
            quantity: 2,
            cost: {
              amountPerQuantity: { amount: '30.00', currencyCode: 'USD' },
              totalAmount: { amount: '60.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              title: 'Product 1',
              product: { id: 'gid://shopify/Product/1', title: 'Product' },
            },
          },
          {
            id: 'line2',
            quantity: 1,
            cost: {
              amountPerQuantity: { amount: '0.00', currencyCode: 'USD' },
              totalAmount: { amount: '0.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/999',
              title: 'Free Gift',
              product: { id: 'gid://shopify/Product/99', title: 'Gift' },
            },
          },
        ],
        buyerIdentity: null,
      },
      shop: {
        freeGiftRules: {
          type: 'json',
          jsonValue: [
            {
              threshold: 50,
              giftVariantId: 'gid://shopify/ProductVariant/999',
              quantity: 1,
              title: 'Free Gift',
            },
          ],
        },
      },
    });

    expect(result).toEqual({ operations: [] });
  });

  it('respects customer tag requirements', () => {
    const result = cartTransformRun({
      cart: {
        lines: [
          {
            id: 'line1',
            quantity: 2,
            cost: {
              amountPerQuantity: { amount: '30.00', currencyCode: 'USD' },
              totalAmount: { amount: '60.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              title: 'Product 1',
              product: { id: 'gid://shopify/Product/1', title: 'Product' },
            },
          },
        ],
        buyerIdentity: {
          customer: {
            hasTags: [{ tag: 'VIP', hasTag: true }],
          },
        },
      },
      shop: {
        freeGiftRules: {
          type: 'json',
          jsonValue: [
            {
              threshold: 50,
              giftVariantId: 'gid://shopify/ProductVariant/999',
              quantity: 1,
              title: 'VIP Free Gift',
              requiredTags: ['VIP'],
            },
          ],
        },
      },
    });

    expect(result.operations).toHaveLength(1);
  });

  it('does not add gift when customer lacks required tag', () => {
    const result = cartTransformRun({
      cart: {
        lines: [
          {
            id: 'line1',
            quantity: 2,
            cost: {
              amountPerQuantity: { amount: '30.00', currencyCode: 'USD' },
              totalAmount: { amount: '60.00', currencyCode: 'USD' },
            },
            merchandise: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              title: 'Product 1',
              product: { id: 'gid://shopify/Product/1', title: 'Product' },
            },
          },
        ],
        buyerIdentity: {
          customer: {
            hasTags: [{ tag: 'Regular', hasTag: true }],
          },
        },
      },
      shop: {
        freeGiftRules: {
          type: 'json',
          jsonValue: [
            {
              threshold: 50,
              giftVariantId: 'gid://shopify/ProductVariant/999',
              quantity: 1,
              title: 'VIP Free Gift',
              requiredTags: ['VIP'],
            },
          ],
        },
      },
    });

    expect(result).toEqual({ operations: [] });
  });
});
