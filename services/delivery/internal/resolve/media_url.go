package resolve

import "github.com/antigravity/newsroom/services/delivery/internal/store"

func AssetDeliveryURL(cdnBaseURL string, asset *store.AssetDeliveryRow) string {
	if asset.CfImagesID != nil && *asset.CfImagesID != "" {
		return cdnBaseURL + "/cdn/images/" + *asset.CfImagesID
	}
	return cdnBaseURL + "/assets/" + asset.ID
}
