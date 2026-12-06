Pod::Spec.new do |s|
  s.name           = 'PickldPlaces'
  s.version        = '1.0.0'
  s.summary        = 'Places near a point from Apple Maps, for the Place sticker'
  s.author         = 'Pickld'
  s.homepage       = 'https://pickld.me'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'MapKit', 'CoreLocation'
  s.swift_version  = '5.9'
  s.source_files   = '**/*.swift'
end
