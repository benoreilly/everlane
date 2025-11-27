import { useEffect, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(
    `#graphql
      query getShopMetafield {
        shop {
          id
          metafield(namespace: "free_gift", key: "rules") {
            value
          }
        }
      }
    `,
  );

  const data = await response.json();

  const shopId = data.data.shop.id;
  const metafieldValue = data.data.shop.metafield?.value;

  const rules = {
    activated: true,
    threshold: 100,
    gift_items: [],
    autoQualified: [],
  };

  if (metafieldValue) {
    const parsed = JSON.parse(metafieldValue);

    rules.activated = Boolean(parsed.activated);
    rules.threshold = parsed.threshold || 100;
    rules.autoQualified = parsed.autoQualified || [];
    rules.gift_items = parsed.gift_items || [];
  }

  return { rules, shopId };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const rules = JSON.parse(formData.get("rules"));
  const shopId = formData.get("shopId");

  const response = await admin.graphql(
    `#graphql
      mutation updateShopMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            value
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
    {
      variables: {
        metafields: [
          {
            namespace: "free_gift",
            key: "rules",
            type: "json",
            value: JSON.stringify(rules),
            ownerId: shopId,
          },
        ],
      },
    },
  );

  const result = await response.json();

  return {
    success: !result.data.metafieldsSet.userErrors.length,
    errors: result.data.metafieldsSet.userErrors,
  };
};

export default function Index() {
  const { rules, shopId } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const [activated, setActivated] = useState(rules.activated);
  const [threshold, setThreshold] = useState(rules.threshold.toString());
  const [giftItems, setGiftItems] = useState(rules.gift_items || []);

  const [autoQualified, setAutoQualified] = useState(rules.autoQualified || []);
  const [newVariantId, setNewVariantId] = useState("");
  const [newCustomerTag, setNewCustomerTag] = useState("");

  useEffect(() => {
    setGiftItems(rules.gift_items || []);
    setAutoQualified(rules.autoQualified || []);
    setActivated(rules.activated);
    setThreshold(rules.threshold.toString());
  }, [rules]);

  const isLoading =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  useEffect(() => {
    if (fetcher.data?.success) {
      shopify.toast.show("Settings saved successdfully!");
    } else if (fetcher.data?.success === false) {
      shopify.toast.show("Error saving settings", { isError: true });
    }
  }, [fetcher.data, shopify]);

  const handleSave = () => {
    const formData = new FormData();
    formData.append(
      "rules",
      JSON.stringify({
        activated: activated,
        threshold: parseFloat(threshold),
        gift_items: giftItems,
        autoQualified: autoQualified,
      }),
    );
    formData.append("shopId", shopId);

    fetcher.submit(formData, { method: "POST" });
  };

  const handleAddGift = () => {
    if (newVariantId && !giftItems.includes(newVariantId)) {
      setGiftItems([...giftItems, newVariantId]);
      setNewVariantId("");
    }
  };

  const handleRemoveGift = (variantId) => {
    setGiftItems(giftItems.filter((id) => id !== variantId));
  };

  const handleAddLoyaltyTag = () => {
    if (newCustomerTag && !autoQualified.includes(newCustomerTag)) {
      setAutoQualified([...autoQualified, newCustomerTag]);
      setNewCustomerTag("");
    }
  };

  const handleRemoveLoyaltyTag = (tier) => {
    setAutoQualified(autoQualified.filter((r) => r !== tier));
  };

  return (
    <s-page heading="Free Gift Settings">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={handleSave}
        {...(isLoading ? { loading: true } : {})}
      >
        Save Settings
      </s-button>

      <s-section heading="App Status">
        <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
          <s-checkbox
            checked={activated}
            onInput={(e) => setActivated(e.target.checked)}
          >
            Free gift feature is {activated ? "active" : "inactive"}
          </s-checkbox>
          <s-paragraph style={{ margin: 0 }}>
            Turn the free gift feature on or off for your store.
          </s-paragraph>
        </s-stack>
      </s-section>

      <s-section heading="Gift Threshold">
        <s-paragraph>
          Set the minimum cart value required for customers to qualify for a
          free gift.
        </s-paragraph>
        <s-stack direction="block" gap="base">
          <s-text-field
            label="Minimum cart value (USD)"
            type="number"
            value={threshold}
            onInput={(e) => setThreshold(e.target.value)}
            prefix="$"
          />
        </s-stack>
      </s-section>

      <s-section heading="Auto-Qualified Customer Tags">
        <s-paragraph>
          Customers with these loyalty tags automatically qualify for free gifts
          without meeting the threshold.
        </s-paragraph>

        <s-stack direction="block" gap="base">
          <s-stack direction="inline" gap="base">
            <s-text-field
              label="Loyalty Tier Tag"
              value={newCustomerTag}
              onInput={(e) => setNewCustomerTag(e.target.value.toUpperCase())}
              placeholder="VIP"
              style={{ flexGrow: 1 }}
            />
            <s-button
              onClick={handleAddLoyaltyTag}
              style={{ marginTop: "26px" }}
            >
              Add Tier
            </s-button>
          </s-stack>

          {autoQualified.length > 0 && (
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-stack direction="block" gap="base">
                {autoQualified.map((tier) => (
                  <s-stack
                    key={tier}
                    direction="inline"
                    gap="base"
                    style={{
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <s-text>{tier}</s-text>
                    <s-button
                      variant="tertiary"
                      onClick={() => handleRemoveLoyaltyTag(tier)}
                    >
                      Remove
                    </s-button>
                  </s-stack>
                ))}
              </s-stack>
            </s-box>
          )}

          {autoQualified.length === 0 && (
            <s-banner status="info">
              No auto-qualified loyalty tags added. Add a loyalty tier tag
              above.
            </s-banner>
          )}
        </s-stack>
      </s-section>

      <s-section heading="Gift Products">
        <s-paragraph>
          Add product variant GIDs that customers can choose as their free gift.
        </s-paragraph>

        <s-stack direction="block" gap="base">
          <s-stack direction="inline" gap="base">
            <s-text-field
              label="Product Variant GID"
              value={newVariantId}
              onInput={(e) => setNewVariantId(e.target.value)}
              placeholder="gid://shopify/ProductVariant/123456"
              style={{ flexGrow: 1 }}
            />
            <s-button onClick={handleAddGift} style={{ marginTop: "26px" }}>
              Add Gift
            </s-button>
          </s-stack>

          {giftItems.length > 0 && (
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-stack direction="block" gap="base">
                {giftItems.map((variantId) => (
                  <s-stack
                    key={variantId}
                    direction="inline"
                    gap="base"
                    style={{
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <s-text>{variantId}</s-text>
                    <s-button
                      variant="tertiary"
                      onClick={() => handleRemoveGift(variantId)}
                    >
                      Remove
                    </s-button>
                  </s-stack>
                ))}
              </s-stack>
            </s-box>
          )}

          {giftItems.length === 0 && (
            <s-banner status="info">
              No gift products added yet. Add a product variant GID above.
            </s-banner>
          )}
        </s-stack>
      </s-section>

      <s-section slot="aside" heading="How it works">
        <s-unordered-list>
          <s-list-item>
            Toggle the feature on/off with the activation checkbox
          </s-list-item>
          <s-list-item>Set a minimum cart threshold (e.g., $100)</s-list-item>
          <s-list-item>
            Add customer loyalty tiers that always qualify (e.g., VIP)
          </s-list-item>
          <s-list-item>
            Add product variants that can be selected as free gifts
          </s-list-item>
          <s-list-item>
            Your Cart Transform function will automatically apply $0 pricing
          </s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
