import mongoose from "mongoose";

// Mongoose creates a collection for every model at startup, even unused ones. Atlas
// caps collections per cluster, so those empties eventually block real saves. Here a
// collection (with its indexes) is only created just before its first write.
// Must be imported before any model: global plugins only reach models compiled later.
mongoose.set("autoCreate", false);
mongoose.set("autoIndex", false);

const ready = new Map<string, Promise<void>>();

const ensureCollection = (model: mongoose.Model<any>): Promise<void> => {
  const name = model.collection.name;
  let pending = ready.get(name);
  if (!pending) {
    pending = (async () => {
      const exists = await model.db.db!.listCollections({ name }, { nameOnly: true }).hasNext();
      // Existing collections had their indexes built at startup.
      if (!exists) await model.createIndexes();
    })();
    ready.set(name, pending);
    pending.catch(() => ready.delete(name));
  }
  return pending;
};

mongoose.plugin((schema: mongoose.Schema) => {
  schema.pre("save", async function (this: any) {
    if (this.$isSubdocument) return;
    await ensureCollection(this.constructor);
  });
  schema.pre("insertMany", async function (this: any) {
    await ensureCollection(this);
  });
  schema.pre("bulkWrite", async function (this: any) {
    await ensureCollection(this);
  });
  schema.pre(["findOneAndUpdate", "findOneAndReplace", "updateOne", "updateMany", "replaceOne"], async function (this: any) {
    if (this.getOptions?.().upsert) await ensureCollection(this.model);
  });
});

/** Startup index build, limited to collections that already exist. */
export async function buildExistingIndexes(): Promise<void> {
  const collections = await mongoose.connection.db!.listCollections({}, { nameOnly: true }).toArray();
  const names = new Set(collections.map((collection) => collection.name));
  await Promise.all(
    Object.values(mongoose.models)
      .filter((model) => names.has(model.collection.name))
      .map((model) =>
        model.createIndexes().catch((error: any) => {
          console.error(`Index build failed for ${model.collection.name}:`, error?.message || error);
        }),
      ),
  );
}
