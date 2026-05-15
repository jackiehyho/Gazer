export default function MockWebsite() {
  return (
    <div className="w-full min-h-screen bg-white text-gray-900 font-sans select-none pointer-events-none">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-4 border-b border-gray-100">
        <div className="text-xl font-bold text-indigo-600">Acme Store</div>
        <div className="flex items-center gap-6 text-sm text-gray-600">
          <span>Products</span>
          <span>Pricing</span>
          <span>About</span>
          <span>Contact</span>
        </div>
        <button className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg">
          Get Started
        </button>
      </nav>

      {/* Hero */}
      <div className="px-8 py-16 max-w-6xl mx-auto flex gap-12 items-center">
        <div className="flex-1">
          <div className="inline-block bg-indigo-50 text-indigo-600 text-xs font-medium px-3 py-1 rounded-full mb-4">
            New arrival
          </div>
          <h1 className="text-5xl font-bold leading-tight text-gray-900 mb-4">
            The perfect bag<br />for every journey
          </h1>
          <p className="text-gray-500 text-lg mb-8 max-w-md">
            Handcrafted from premium full-grain leather. Built to last a lifetime.
          </p>
          <div className="flex items-center gap-4">
            <button className="bg-indigo-600 text-white font-medium px-6 py-3 rounded-xl hover:bg-indigo-700">
              Shop Now — $189
            </button>
            <button className="text-gray-600 text-sm underline">View all styles</button>
          </div>
        </div>
        <div className="flex-1 flex gap-3">
          <div className="flex-1 h-72 bg-amber-100 rounded-2xl" />
          <div className="w-32 flex flex-col gap-3">
            <div className="flex-1 bg-amber-200 rounded-xl" />
            <div className="flex-1 bg-stone-200 rounded-xl" />
          </div>
        </div>
      </div>

      {/* Product grid */}
      <div className="px-8 pb-16 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold">Featured Products</h2>
          <span className="text-indigo-600 text-sm">View all →</span>
        </div>
        <div className="grid grid-cols-3 gap-6">
          {PRODUCTS.map((p) => (
            <ProductCard key={p.name} {...p} />
          ))}
        </div>
      </div>
    </div>
  )
}

function ProductCard({ name, price, tag, color }) {
  return (
    <div className="rounded-2xl overflow-hidden border border-gray-100">
      <div className={`h-48 ${color}`} />
      <div className="p-4">
        {tag && (
          <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">{tag}</span>
        )}
        <p className="font-medium mt-1">{name}</p>
        <div className="flex items-center justify-between mt-2">
          <span className="text-gray-900 font-semibold">{price}</span>
          <button className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg">Add to cart</button>
        </div>
      </div>
    </div>
  )
}

const PRODUCTS = [
  { name: 'Weekender Tote', price: '$189', tag: 'Best Seller', color: 'bg-amber-100' },
  { name: 'City Commuter', price: '$149', tag: 'New', color: 'bg-stone-200' },
  { name: 'Trail Pack 32L', price: '$229', tag: null, color: 'bg-slate-200' },
]
