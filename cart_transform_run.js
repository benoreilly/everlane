// @ts-check

/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 */

/**
 * @type {{ operations: any[] }}
 */

/**
 * @param {CartTransformRunInput} input
 * @returns {{ operations: any[] }}
 */

export function cartTransformRun(input) {
  // Check if free gift rules are configured
  if (!input.shop.freeGiftRules?.jsonValue) {
    return { operations: [] };
  }

  const rules = input.shop.freeGiftRules.jsonValue;

  // Check if feature is activated
  if (!rules.activated) {
    return { operations: [] };
  }

  // Validate threshold
  const threshold = parseFloat(rules.threshold) || 0;
  const giftVariantIds = rules.gift_items || [];
  const autoQualified = rules.autoQualified || [];

  const cartSubtotal = input.cart.lines.reduce((total, line) => {
    if (line.isFreeGift?.value === "true") {
      return total;
    }
    return total + parseFloat(line.cost.totalAmount.amount);
  }, 0);

  const customerTier = input.cart.buyerIdentity?.customer?.loyaltyTier?.value;

  const isAutoQualifiedByTier =
    customerTier && autoQualified.includes(customerTier);
  const qualifiesForGift = cartSubtotal >= threshold || isAutoQualifiedByTier;

  const operations = input.cart.lines.reduce(
    /** @param {any[]} acc */
    (acc, cartLine) => {
      const updateOperation = buildFreeGiftUpdateOperation(
        cartLine,
        giftVariantIds,
        qualifiesForGift,
      );

      if (updateOperation) {
        return [...acc, { lineUpdate: updateOperation }];
      }

      return acc;
    },
    [],
  );

  return operations.length > 0 ? { operations } : { operations: [] };
}

/**
 * Build update operation to set free gift price to $0 or restore original price
 * @param {CartTransformRunInput['cart']['lines'][number]} cartLine
 * @param {string[]} giftVariantIds - Array of valid gift variant IDs
 * @param {boolean} qualifiesForGift - Whether customer qualifies for free gift
 * @returns {any | null}
 */

function buildFreeGiftUpdateOperation(
  cartLine,
  giftVariantIds,
  qualifiesForGift,
) {
  const { id: cartLineId, merchandise, isFreeGift } = cartLine;

  // Only process ProductVariant merchandise
  if (merchandise.__typename !== "ProductVariant") {
    return null;
  }

  const isMarkedAsFreeGift = isFreeGift?.value === "true";
  const isValidGiftVariant = giftVariantIds.includes(merchandise.id);

  // Only update if this is marked as a free gift AND is a valid gift variant
  if (!isMarkedAsFreeGift || !isValidGiftVariant) {
    return null;
  }

  if (qualifiesForGift) {
    return {
      cartLineId,
      price: {
        adjustment: {
          fixedPricePerUnit: {
            amount: "0.00",
          },
        },
      },
    };
  }

  return null;
}
