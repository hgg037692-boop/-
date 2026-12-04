import { formatYuan } from '@/domain/commerce'
import { ProductTools } from '@/components/admin-widgets'
import { prisma } from '@/server/db'

export const metadata = { title: '商品管理' }

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({ include: { skus: true, category: true }, orderBy: [{ zone: 'asc' }, { sort: 'asc' }] }),
    prisma.category.findMany({ orderBy: { sort: 'asc' } }),
  ])
  return (
    <>
      <h1>商品</h1>
      <ProductTools categories={categories.map((item) => ({ id: item.id, name: item.name, zone: item.zone }))} />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>商品</th><th>专区</th><th>状态</th><th>规格 / 价格 / 库存</th></tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td>
                  <strong>{product.name}</strong>
                  <br />
                  <span className="muted">{product.category.name}</span>
                </td>
                <td>{product.zone}</td>
                <td>{product.status === 'ON' ? '在售' : '下架'}</td>
                <td>
                  <div className="muted" style={{ marginBottom: 6 }}>
                    {product.skus.map((sku) => `${sku.name} ${formatYuan(sku.priceFen)} / ${sku.stock}`).join('；')}
                  </div>
                  <ProductTools
                    categories={[]}
                    product={{
                      id: product.id,
                      status: product.status,
                      skus: product.skus.map((sku) => ({
                        id: sku.id,
                        name: sku.name,
                        priceFen: sku.priceFen,
                        stock: sku.stock,
                        status: sku.status,
                      })),
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
