import AssetDB from "../models/AssetDB.js";

export const getAllAssets = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const assets = await AssetDB.getAllAssets(userLocationId);
    res.json({
      success: true,
      data: assets,
      message: "Hierarchical assets retrieved successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error fetching hierarchical assets:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch hierarchical assets",
      error: error.message,
    });
  }
};

export const addAsset = async (req, res) => {
  try {
    // Use validated data from middleware
    const assetData = req.validatedData;
    const userLocationId = req.user?.locationId;

    // Assign user's location to the new asset if available
    if (userLocationId) {
      assetData.locationId = userLocationId;
    }

    const result = await AssetDB.addAsset(assetData);

    // Return appropriate response based on result status
    if (result.status === "warning") {
      return res.status(200).json({
        success: true,
        data: result,
        message: result.message,
        warning: true,
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      });
    }

    res.json({
      success: true,
      data: result,
      message: result.message,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error adding asset:", error);
    res.status(500).json({
      success: false,
      message: "Failed to add asset",
      error: error.message,
    });
  }
};

export const bulkUploadAssets = async (req, res) => {
  try {
    // Use validated data from middleware
    const { assets } = req.validatedData;
    const userLocationId = req.user?.locationId;

    // Assign user's location to all assets if available
    if (userLocationId) {
      assets.forEach((asset) => {
        asset.locationId = userLocationId;
      });
    }

    const result = await AssetDB.bulkUploadAssets(assets);
    res.json({
      success: true,
      data: result,
      message: result.message,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error bulk uploading assets:", error);
    res.status(500).json({
      success: false,
      message: "Failed to bulk upload assets",
      error: error.message,
    });
  }
};

export const bulkUploadFromExcel = async (req, res) => {
  try {
    // Receive data directly from frontend (already converted from Excel)
    const jsonData = req.body.data || req.body;
    const userLocationId = req.user?.locationId;

    if (!jsonData || !Array.isArray(jsonData) || jsonData.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No data provided or invalid data format",
      });
    }

    console.log("📊 Received data:", jsonData.length, "rows");

    // Use the database method instead of controller logic
    const results = await AssetDB.bulkUploadFromExcelData(
      jsonData,
      userLocationId,
    );

    res.json({
      success: true,
      message: `Excel processed successfully. ${results.successful} successful, ${results.duplicates} duplicates, ${results.failed} failed.`,
      data: {
        summary: results,
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
    });
  } catch (error) {
    console.error("Error processing Excel file:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process Excel file",
      error: error.message,
    });
  }
};
