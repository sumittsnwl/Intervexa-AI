import logging
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from app.core.config import settings

logger = logging.getLogger(__name__)

# --- Mock Database Engine Fallback for Local Sandbox Testing ---
class MockCursor:
    def __init__(self, data):
        self.data = data
        
    async def to_list(self, length=100):
        return self.data[:length]

class MockCollection:
    def __init__(self, name):
        self.name = name
        if not hasattr(MockCollection, "_store"):
            MockCollection._store = {}
        if name not in MockCollection._store:
            MockCollection._store[name] = []
            
    @property
    def data(self):
        return MockCollection._store[self.name]

    async def insert_one(self, doc):
        from bson import ObjectId
        if "_id" not in doc:
            doc["_id"] = ObjectId()
        self.data.append(doc)
        class InsertResult:
            inserted_id = doc["_id"]
        return InsertResult()

    async def insert_many(self, docs):
        from bson import ObjectId
        for doc in docs:
            if "_id" not in doc:
                doc["_id"] = ObjectId()
            self.data.append(doc)
        return True

    async def find_one(self, query, sort=None):
        matching_docs = []
        for doc in self.data:
            match = True
            for k, v in query.items():
                # Convert string IDs to bson ObjectId if needed
                if k == "_id" and isinstance(v, str):
                    from bson import ObjectId
                    v = ObjectId(v)
                doc_val = doc.get(k)
                if doc_val != v:
                    match = False
                    break
            if match:
                matching_docs.append(doc)
                
        if sort:
            for field, order in reversed(sort):
                matching_docs.sort(
                    key=lambda x: x.get(field) if x.get(field) is not None else datetime.min, 
                    reverse=(order == -1)
                )
                
        return matching_docs[0] if matching_docs else None

    def find(self, query):
        results = []
        for doc in self.data:
            match = True
            for k, v in query.items():
                if k == "_id" and isinstance(v, str):
                    from bson import ObjectId
                    v = ObjectId(v)
                doc_val = doc.get(k)
                if doc_val != v:
                    match = False
                    break
            if match:
                results.append(doc)
        return MockCursor(results)

    async def count_documents(self, query):
        count = 0
        for doc in self.data:
            match = True
            for k, v in query.items():
                if doc.get(k) != v:
                    match = False
                    break
            if match:
                count += 1
        return count

    async def update_one(self, query, update):
        doc = await self.find_one(query)
        if doc and "$set" in update:
            for k, v in update["$set"].items():
                doc[k] = v
        class UpdateResult:
            modified_count = 1
        return UpdateResult()

class MockDatabase:
    def __init__(self):
        self.client = self
        
    def __getitem__(self, name):
        return MockCollection(name)

# --- Database Manager Implementation ---
class DatabaseManager:
    client: AsyncIOMotorClient = None
    db: AsyncIOMotorDatabase = None

    async def connect_to_database(self) -> None:
        """Establish MongoDB connection with connection pooling."""
        if self.client is not None:
            logger.warning("MongoDB client is already initialized.")
            return

        try:
            logger.info("Connecting to MongoDB Atlas...")
            import certifi
            self.client = AsyncIOMotorClient(
                settings.MONGODB_URL,
                maxPoolSize=100,
                minPoolSize=10,
                serverSelectionTimeoutMS=5000,
                tlsCAFile=certifi.where()
            )
            self.db = self.client[settings.DATABASE_NAME]
            
            # Verify the connection via ping
            await self.client.admin.command("ping")
            logger.info(f"Successfully connected to MongoDB database: {settings.DATABASE_NAME}")
        except Exception as e:
            logger.error(f"Could not connect to MongoDB Atlas on startup: {e}")
            if settings.ALLOW_MOCK_DB:
                logger.warning(
                    "ALLOW_MOCK_DB=true: Initializing in-memory Mock Database. "
                    "Data will NOT persist across restarts. This must never be set in production."
                )
                self.db = MockDatabase()
            else:
                logger.error(
                    "ALLOW_MOCK_DB is not set, so the app will NOT silently fall back to a "
                    "fake in-memory database. Fix MONGODB_URL and restart. "
                    "(Set ALLOW_MOCK_DB=true only for local sandbox testing without MongoDB.)"
                )
                raise

    async def close_database_connection(self) -> None:
        """Close the MongoDB connection pool."""
        if self.client is None:
            logger.warning("MongoDB client is not initialized.")
            return

        try:
            logger.info("Closing MongoDB connections...")
            self.client.close()
            self.client = None
            self.db = None
            logger.info("MongoDB connections closed.")
        except Exception as e:
            logger.error(f"Error while closing MongoDB connection: {e}")

db_manager = DatabaseManager()

# FastAPI Dependency
async def get_db() -> AsyncIOMotorDatabase:
    """Dependency to retrieve the active database instance."""
    if db_manager.db is None:
        raise RuntimeError("Database connection has not been initialized. Please check MongoDB configuration.")
    return db_manager.db
