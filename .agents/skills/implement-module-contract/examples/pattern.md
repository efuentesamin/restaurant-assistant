# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
interface PricingPort { quote(input: LocalQuoteRequest): Promise<LocalQuote>; }
class CatalogAdapter implements PricingPort {
  constructor(private readonly catalog: CatalogPublicApi) {}
  async quote(input: LocalQuoteRequest) { return mapQuote(await this.catalog.quote(mapRequest(input))); }
}
```
