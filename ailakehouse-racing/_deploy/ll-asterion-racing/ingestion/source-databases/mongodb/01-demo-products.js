const catalog = db.getSiblingDB(process.env.MONGO_INITDB_DATABASE || 'catalog');

catalog.demo_products.bulkWrite([
  {
    updateOne: {
      filter: { _id: 101 },
      update: { $set: { product_name: 'Velocityworks BRACKET-B', category: 'Pump Mounting', unit_price: 12.03 } },
      upsert: true,
    },
  },
  {
    updateOne: {
      filter: { _id: 102 },
      update: { $set: { product_name: 'Trailforge Mounting sleeve series 1', category: 'Pump Mounting', unit_price: 257.07 } },
      upsert: true,
    },
  },
  {
    updateOne: {
      filter: { _id: 103 },
      update: { $set: { product_name: 'Velocityworks Fuel Pump Assembly', category: 'Fuel Delivery', unit_price: 162.66 } },
      upsert: true,
    },
  },
]);
