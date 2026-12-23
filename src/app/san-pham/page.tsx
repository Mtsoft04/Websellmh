import { Suspense } from "react";
import { SearchCatalog } from "./catalog";

export default function ProductsPage() {
  return (
    <main className="wrap py-8">
      <Suspense fallback="Đang tải...">
        <SearchCatalog />
      </Suspense>
    </main>
  );
}
