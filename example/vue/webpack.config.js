const webpack = require('@nativescript/webpack')
module.exports = env => {
  webpack.init(env)
  webpack.Utils.addCopyRule('assets/**/*')
  return webpack.resolveConfig()
}
