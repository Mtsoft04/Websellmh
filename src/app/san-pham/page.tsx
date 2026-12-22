import { Suspense } from "react";
import { SearchCatalog } from "./catalog";

export default function ProductsPage(){
  return <main className="wrap py-8">
    <h1 className="text-2xl font-bold mb-5">Sản phẩm</h1>
    <Suspense fallback="Đang tải..."><SearchCatalog/></Suspense>
  </main>
}
