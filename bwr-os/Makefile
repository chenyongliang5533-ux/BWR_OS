#
# Copyright (C) 2025-2026 Bitswaving IoT
# This is free software, licensed under the GNU General Public License v2.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=bwr-os
PKG_VERSION:=1.0.0
PKG_RELEASE:=1

PKG_MAINTAINER:=Leon <leon@bitswaving.com>
PKG_LICENSE:=GPL-2.0

include $(INCLUDE_DIR)/package.mk

# ─────────────────────────────────────────────────────────────────
# Package definition
# ─────────────────────────────────────────────────────────────────
define Package/bwr-os
  SECTION:=net
  CATEGORY:=Network
  TITLE:=BWR_OS — Industrial Router Web Management
  DEPENDS:=+uhttpd +rpcd +rpcd-mod-ucode +ucode +ucode-mod-uci \
	   +ucode-mod-ubus +ucode-mod-fs +jsonfilter +coreutils-stty
  PKGARCH:=all
endef

define Package/bwr-os/description
  BWR_OS is the web management interface for BWR352 industrial 4G routers.
  Includes a Vanilla JS SPA frontend, ucode-based backend API modules
  registered via rpcd, and a modem polling daemon for Fibocom/Quectel modules.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	$(CP) ./htdocs $(PKG_BUILD_DIR)/
	$(CP) ./files $(PKG_BUILD_DIR)/
endef

# ─────────────────────────────────────────────────────────────────
# No source to compile — this is a pure install package
# ─────────────────────────────────────────────────────────────────
define Build/Compile
endef

# ─────────────────────────────────────────────────────────────────
# Install — place every file in its correct location
# ─────────────────────────────────────────────────────────────────
define Package/bwr-os/install
	# ── Frontend: Web UI ──────────────────────────────────────
	$(INSTALL_DIR) $(1)/www
	$(INSTALL_DIR) $(1)/www/assets/css
	$(INSTALL_DIR) $(1)/www/assets/js/core
	$(INSTALL_DIR) $(1)/www/assets/js/components
	$(INSTALL_DIR) $(1)/www/assets/js/pages
	$(INSTALL_DIR) $(1)/www/assets/img

	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/index.html              $(1)/www/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/app.html                $(1)/www/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/css/base.css     $(1)/www/assets/css/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/img/logo.png     $(1)/www/assets/img/

	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/js/core/api.js       $(1)/www/assets/js/core/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/js/core/router.js    $(1)/www/assets/js/core/

	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/js/components/layout.js  $(1)/www/assets/js/components/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/js/components/icons.js   $(1)/www/assets/js/components/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/assets/js/components/toast.js   $(1)/www/assets/js/components/

	$(CP) $(PKG_BUILD_DIR)/htdocs/assets/js/pages/*.js $(1)/www/assets/js/pages/

	# ── Backend: rpcd ucode plugin + ACL ──────────────────────
	$(INSTALL_DIR) $(1)/usr/share/rpcd/ucode
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/files/usr/share/rpcd/ucode/bwr.uc      $(1)/usr/share/rpcd/ucode/
	$(CP) $(PKG_BUILD_DIR)/files/usr/share/rpcd/acl.d/*.json $(1)/usr/share/rpcd/acl.d/

	# ── Backend: BWR API modules ──────────────────────────────
	$(INSTALL_DIR) $(1)/usr/share/bwr-os/api
	$(CP) $(PKG_BUILD_DIR)/files/usr/share/bwr-os/api/*.uc $(1)/usr/share/bwr-os/api/

	# ── Daemon: modem polling ─────────────────────────────────
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/files/usr/bin/bwr-modem  $(1)/usr/bin/

	# ── Init script: procd service ────────────────────────────
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/files/etc/init.d/bwr-modem  $(1)/etc/init.d/

	# ── UCI default config ────────────────────────────────────
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(PKG_BUILD_DIR)/files/etc/config/bwr  $(1)/etc/config/

	# ── uhttpd config fragment ────────────────────────────────
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/files/etc/uci-defaults/99-bwr-os-uhttpd  $(1)/etc/uci-defaults/
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/files/etc/uci-defaults/98-bwr-os-cellular  $(1)/etc/uci-defaults/

	# ── Firmware version ──────────────────────────────────────
	$(INSTALL_DIR) $(1)/etc
	echo "v$(PKG_VERSION)-$(PKG_RELEASE)" > $(1)/etc/bwr_version	
endef

# ─────────────────────────────────────────────────────────────────
# Post-install: enable services, restart rpcd
# ─────────────────────────────────────────────────────────────────
define Package/bwr-os/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
# Enable modem daemon
/etc/init.d/bwr-modem enable 2>/dev/null
# Restart rpcd to load new ucode plugins
/etc/init.d/rpcd restart 2>/dev/null
# Run uci-defaults if not already
[ -x /etc/uci-defaults/99-bwr-os-uhttpd ] && /etc/uci-defaults/99-bwr-os-uhttpd && rm -f /etc/uci-defaults/99-bwr-os-uhttpd
exit 0
endef

# ─────────────────────────────────────────────────────────────────
# UCI defaults preserved across sysupgrade
# ─────────────────────────────────────────────────────────────────
define Package/bwr-os/conffiles
/etc/config/bwr
endef

$(eval $(call BuildPackage,bwr-os))
