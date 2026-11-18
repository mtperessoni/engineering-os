// Stub of a read-only schema introspection against a named environment (eval fixture). Prints the type the plan rests on.
const env = process.argv[2] ?? 'staging';
console.log(`# schema served by ${env} (introspection, read-only)`);
console.log('type StockItem {\n  id: ID!\n  name: String!\n  count: Int!\n  parLevel: Int\n}');
console.log('type Query {\n  stockItems(filters: JSON): [StockItem!]!\n  countTemplatesUsingItem(itemId: ID!): [CountTemplate!]!\n}');
